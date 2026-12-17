import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { INSTALLMENT_INTERVAL_DAYS } from "../../../../lib/packages.js";
import { updateAfterPayment } from "../../../../lib/installments.js";

export const runtime = "nodejs";

function getStripe() {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }

  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

function getSupabaseAdmin() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  ) {
    throw new Error(
      "Supabase server environment variables are not configured."
    );
  }

  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    }
  );
}


async function queueOwnerNotification(supabaseAdmin, { eventKey, eventType, subject, body, metadata = {} }) {
  const { error } = await supabaseAdmin.from("owner_notifications").upsert({
    event_key: eventKey,
    event_type: eventType,
    recipient_email: "que@getcharightfitness.com",
    subject,
    body,
    metadata,
    status: "pending",
  }, { onConflict: "event_key", ignoreDuplicates: true });
  if (error) console.error("Unable to queue owner notification:", error);
}

function addDays(date, days) {
  const result = new Date(date);
  result.setUTCDate(result.getUTCDate() + days);
  return result;
}

function toDateString(date) {
  return date.toISOString().slice(0, 10);
}

async function updateMembership(
  supabaseAdmin,
  userId,
  status
) {
  if (!userId) {
    throw new Error("Missing Supabase user ID.");
  }

  const { error } = await supabaseAdmin
    .from("profiles")
    .update({
      membership_status: status,
    })
    .eq("id", userId);

  if (error) {
    throw error;
  }
}

async function activateClientPackage({
  supabaseAdmin,
  userId,
  packageId,
  packageWeeks,
  session,
}) {
  if (!userId || !packageId || !packageWeeks) {
    throw new Error(
      "Missing user, package, or duration for package activation."
    );
  }

  const today = new Date();

  const startDate = toDateString(today);
  const endDate = toDateString(
    addDays(today, packageWeeks * 7)
  );

  // How many payments this plan has, from the checkout metadata.
  const totalPayments = Math.max(
    1,
    Number(session.metadata?.total_payments) || 1
  );

  const isSplitPayment = totalPayments > 1;

  let nextPaymentDate = null;
  let nextPaymentAmountCents = null;

  if (isSplitPayment) {
    // Later payments are the same as the first one, about a month apart.
    nextPaymentDate = toDateString(
      addDays(today, INSTALLMENT_INTERVAL_DAYS)
    );
    nextPaymentAmountCents =
      Number(session.metadata?.installment_cents) || null;
  }

  const stripeCustomerId =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id || null;

  const packageData = {
    status: "active",
    start_date: startDate,
    end_date: endDate,

    stripe_customer_id: stripeCustomerId,
    stripe_checkout_session_id: session.id,

    payment_plan: isSplitPayment
      ? "split"
      : "paid_in_full",

    total_payments: totalPayments,
    payments_completed: 1,

    next_payment_date: nextPaymentDate,
    next_payment_amount_cents:
      nextPaymentAmountCents,

    payment_status: isSplitPayment
      ? "first_payment_paid"
      : "paid_in_full",

    updated_at: new Date().toISOString(),
  };

  const { data: existing, error: existingError } =
    await supabaseAdmin
      .from("client_packages")
      .select("id")
      .eq("user_id", userId)
      .eq("package_id", packageId)
      .maybeSingle();

  if (existingError) {
    throw existingError;
  }

  if (existing?.id) {
    const { error } = await supabaseAdmin
      .from("client_packages")
      .update(packageData)
      .eq("id", existing.id);

    if (error) {
      throw error;
    }

    return;
  }

  const { error } = await supabaseAdmin
    .from("client_packages")
    .insert({
      user_id: userId,
      package_id: packageId,
      ...packageData,
    });

  if (error) {
    throw error;
  }
}

async function handlePackageCheckout({
  supabaseAdmin,
  session,
}) {
  if (session.payment_status !== "paid") {
    return;
  }

  const userId =
    session.metadata?.supabase_user_id ||
    session.client_reference_id;

  const packageId = Number(
    session.metadata?.package_id
  );

  const packageWeeks = Number(
    session.metadata?.package_weeks
  );

  if (!userId) {
    throw new Error(
      "Checkout session is missing the Supabase user ID."
    );
  }

  if (!packageId || !packageWeeks) {
    throw new Error(
      "Checkout session is missing package metadata."
    );
  }

  const { data: coachingPackage, error } =
    await supabaseAdmin
      .from("coaching_packages")
      .select(
        "id, name, duration_weeks, is_active"
      )
      .eq("id", packageId)
      .eq("is_active", true)
      .maybeSingle();

  if (error) {
    throw error;
  }

  if (!coachingPackage) {
    throw new Error(
      `No active coaching package found for package ID ${packageId}.`
    );
  }

  if (
    Number(coachingPackage.duration_weeks) !==
    packageWeeks
  ) {
    throw new Error(
      "Stripe package duration does not match the database package."
    );
  }

  // Write the paid package before unlocking member access. This avoids
  // leaving an active membership behind if package activation fails.
  await activateClientPackage({
    supabaseAdmin,
    userId,
    packageId,
    packageWeeks,
    session,
  });

  await updateMembership(
    supabaseAdmin,
    userId,
    "active"
  );

  const { data: profile } = await supabaseAdmin.from("profiles").select("full_name,email").eq("id", userId).maybeSingle();
  await queueOwnerNotification(supabaseAdmin, {
    eventKey: `client-payment-${session.id}`,
    eventType: "client_payment",
    subject: `New paid coaching client: ${coachingPackage.name}`,
    body: `${profile?.full_name || "A new client"} (${profile?.email || "email unavailable"}) completed payment for ${coachingPackage.name} (${packageWeeks} weeks). Their membership is now active.`,
    metadata: { userId, packageId, packageWeeks, checkoutSessionId: session.id },
  });
}

/*
 * PAYMENT #2 SUCCESS
 *
 * The automatic second-payment route will create
 * a PaymentIntent with:
 *
 * payment_number = 2
 * client_package_id = client_packages.id
 *
 * When Stripe confirms that charge, this handler
 * closes out the split-payment plan.
 */
async function syncCoachSubscription({ supabaseAdmin, subscription }) {
  const workspaceId = subscription.metadata?.workspace_id;
  if (!workspaceId) return;

  const tier = subscription.metadata?.coach_plan || null;
  const limit = Number(subscription.metadata?.client_limit) || null;
  const statusMap = {
    trialing: "trialing",
    active: "active",
    past_due: "past_due",
    unpaid: "past_due",
    canceled: "canceled",
    incomplete: "inactive",
    incomplete_expired: "inactive",
    paused: "inactive",
  };
  const customerId = typeof subscription.customer === "string" ? subscription.customer : subscription.customer?.id || null;

  const { error } = await supabaseAdmin.from("coach_workspaces").update({
    subscription_status: statusMap[subscription.status] || "inactive",
    subscription_tier: tier,
    client_limit: limit,
    stripe_customer_id: customerId,
    stripe_subscription_id: subscription.id,
    updated_at: new Date().toISOString(),
  }).eq("id", workspaceId);
  if (error) throw error;

  const { data: workspace } = await supabaseAdmin.from("coach_workspaces").select("name,contact_email").eq("id", workspaceId).maybeSingle();
  const shouldNotify = ["trialing", "active", "past_due", "unpaid", "canceled", "incomplete_expired"].includes(subscription.status);
  if (shouldNotify) {
    await queueOwnerNotification(supabaseAdmin, {
      eventKey: `coach-subscription-${subscription.id}-${subscription.status}`,
      eventType: subscription.status === "past_due" || subscription.status === "unpaid" ? "coach_payment_problem" : "coach_subscription",
      subject: `Coach subscription ${subscription.status}: ${workspace?.name || tier || "coach"}`,
      body: `${workspace?.name || "A coach workspace"} (${workspace?.contact_email || "email unavailable"}) subscription is now ${subscription.status}. Plan: ${tier || "unknown"}.`,
      metadata: { workspaceId, subscriptionId: subscription.id, status: subscription.status, tier },
    });
  }
}

async function handleCoachCheckout({ supabaseAdmin, stripe, session }) {
  if (session.metadata?.checkout_type !== "coach_subscription" || !session.subscription) return;
  const subscription = await stripe.subscriptions.retrieve(
    typeof session.subscription === "string" ? session.subscription : session.subscription.id
  );
  await syncCoachSubscription({ supabaseAdmin, subscription });
}

/*
 * LATER PAYMENT SUCCESS (payment 2, 3, ...)
 *
 * The daily payment job charges each later payment with
 * metadata payment_number = N and client_package_id.
 * When Stripe confirms the charge, record it and schedule
 * the next one, or close out the plan after the last one.
 */
async function handleSecondPaymentSucceeded({
  supabaseAdmin,
  paymentIntent,
}) {
  const paymentNumber = Number(
    paymentIntent.metadata?.payment_number
  );

  // Payment #1 is recorded by checkout.session.completed.
  if (!paymentNumber || paymentNumber < 2) {
    return;
  }

  const clientPackageId = Number(
    paymentIntent.metadata?.client_package_id
  );

  const userId =
    paymentIntent.metadata?.supabase_user_id;

  if (!clientPackageId || !userId) {
    throw new Error(
      "Plan payment is missing client package metadata."
    );
  }

  const {
    data: clientPackage,
    error: packageError,
  } = await supabaseAdmin
    .from("client_packages")
    .select(
      "id, user_id, payment_plan, total_payments, payments_completed, next_payment_date"
    )
    .eq("id", clientPackageId)
    .eq("user_id", userId)
    .maybeSingle();

  if (packageError) {
    throw packageError;
  }

  if (!clientPackage) {
    throw new Error(
      `Client package ${clientPackageId} was not found.`
    );
  }

  // Idempotent: a retried webhook for a recorded payment changes nothing.
  const update = updateAfterPayment(
    clientPackage,
    paymentNumber,
    new Date().toISOString().slice(0, 10)
  );

  if (!update) {
    return;
  }

  const { error: updateError } =
    await supabaseAdmin
      .from("client_packages")
      .update(update)
      .eq("id", clientPackageId);

  if (updateError) {
    throw updateError;
  }

  const total = Number(clientPackage.total_payments) || paymentNumber;

  await queueOwnerNotification(supabaseAdmin, {
    eventKey: `plan-payment-success-${paymentIntent.id}`,
    eventType: "second_payment_success",
    subject: `Client payment ${paymentNumber} of ${total} received`,
    body: `Payment ${paymentNumber} of ${total} succeeded for client package #${clientPackageId}.${paymentNumber >= total ? " The plan is now paid in full." : ""}`,
    metadata: { clientPackageId, userId, paymentIntentId: paymentIntent.id, paymentNumber },
  });
}

/*
 * LATER PAYMENT FAILURE
 *
 * Do NOT immediately cancel the client's package.
 * We record the failed payment first so it can be
 * handled/retried safely.
 */
async function handleSecondPaymentFailed({
  supabaseAdmin,
  paymentIntent,
}) {
  const paymentNumber = Number(
    paymentIntent.metadata?.payment_number
  );

  if (!paymentNumber || paymentNumber < 2) {
    return;
  }

  const clientPackageId = Number(
    paymentIntent.metadata?.client_package_id
  );

  const userId =
    paymentIntent.metadata?.supabase_user_id;

  if (!clientPackageId || !userId) {
    throw new Error(
      "Failed plan payment is missing client package metadata."
    );
  }

  const {
    data: clientPackage,
    error: packageError,
  } = await supabaseAdmin
    .from("client_packages")
    .select(
      "id, user_id, payments_completed, total_payments"
    )
    .eq("id", clientPackageId)
    .eq("user_id", userId)
    .maybeSingle();

  if (packageError) {
    throw packageError;
  }

  if (!clientPackage) {
    throw new Error(
      `Client package ${clientPackageId} was not found.`
    );
  }

  // Ignore an old or retried failure for a payment already collected.
  if (
    Number(clientPackage.payments_completed) >= paymentNumber
  ) {
    return;
  }

  const { error: updateError } =
    await supabaseAdmin
      .from("client_packages")
      .update({
        payment_status: `payment_${paymentNumber}_failed`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", clientPackageId);

  if (updateError) {
    throw updateError;
  }

  const total = Number(clientPackage.total_payments) || paymentNumber;

  await queueOwnerNotification(supabaseAdmin, {
    eventKey: `plan-payment-failed-${paymentIntent.id}`,
    eventType: "payment_failed",
    subject: "Client payment needs attention",
    body: `Payment ${paymentNumber} of ${total} failed for client package #${clientPackageId}. Review Stripe and contact the client if needed.`,
    metadata: { clientPackageId, userId, paymentIntentId: paymentIntent.id, paymentNumber },
  });
}

export async function POST(request) {
  try {
    const stripe = getStripe();
    const supabaseAdmin =
      getSupabaseAdmin();

    const signature =
      request.headers.get(
        "stripe-signature"
      );

    if (!signature) {
      return new Response(
        "Missing Stripe signature",
        {
          status: 400,
        }
      );
    }

    if (
      !process.env.STRIPE_WEBHOOK_SECRET
    ) {
      throw new Error(
        "STRIPE_WEBHOOK_SECRET is not configured."
      );
    }

    const body = await request.text();

    let event;

    try {
      event =
        stripe.webhooks.constructEvent(
          body,
          signature,
          process.env
            .STRIPE_WEBHOOK_SECRET
        );
    } catch (error) {
      console.error(
        "Webhook signature verification failed:",
        error.message
      );

      return new Response(
        "Invalid webhook signature",
        {
          status: 400,
        }
      );
    }

    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object;

        if (session.mode === "payment") {
          await handlePackageCheckout({ supabaseAdmin, session });
        }
        if (session.mode === "subscription") {
          await handleCoachCheckout({ supabaseAdmin, stripe, session });
        }
        break;
      }

      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted": {
        await syncCoachSubscription({ supabaseAdmin, subscription: event.data.object });
        break;
      }

      case "payment_intent.succeeded": {
        const paymentIntent =
          event.data.object;

        await handleSecondPaymentSucceeded({
          supabaseAdmin,
          paymentIntent,
        });

        break;
      }

      case "payment_intent.payment_failed": {
        const paymentIntent =
          event.data.object;

        await handleSecondPaymentFailed({
          supabaseAdmin,
          paymentIntent,
        });

        break;
      }

      default:
        break;
    }

    return Response.json({
      received: true,
    });
  } catch (error) {
    console.error(
      "Stripe webhook error:",
      error
    );

    return new Response(
      "Webhook processing failed",
      {
        status: 500,
      }
    );
  }
}
