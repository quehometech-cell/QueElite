import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import {
  hasPaymentsRemaining,
  nextPaymentNumber,
  updateAfterPayment,
} from "../../../lib/installments.js";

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

function getTodayUTC() {
  return new Date().toISOString().slice(0, 10);
}

async function getSavedPaymentMethod(stripe, customerId) {
  const customer = await stripe.customers.retrieve(customerId);

  if (customer.deleted) {
    throw new Error(
      `Stripe customer ${customerId} has been deleted.`
    );
  }

  const defaultPaymentMethod =
    customer.invoice_settings?.default_payment_method;

  if (typeof defaultPaymentMethod === "string") {
    return defaultPaymentMethod;
  }

  if (defaultPaymentMethod?.id) {
    return defaultPaymentMethod.id;
  }

  const paymentMethods = await stripe.paymentMethods.list({
    customer: customerId,
    type: "card",
    limit: 1,
  });

  if (!paymentMethods.data.length) {
    throw new Error(
      `No saved payment method found for Stripe customer ${customerId}.`
    );
  }

  return paymentMethods.data[0].id;
}

async function recordPayment(supabaseAdmin, clientPackage, paymentNumber) {
  const update = updateAfterPayment(
    clientPackage,
    paymentNumber,
    getTodayUTC()
  );
  if (!update) return;

  const { error } = await supabaseAdmin
    .from("client_packages")
    .update(update)
    .eq("id", clientPackage.id);

  if (error) throw error;
}

async function processClientPackage({
  stripe,
  supabaseAdmin,
  clientPackage,
}) {
  if (!hasPaymentsRemaining(clientPackage)) {
    return {
      id: clientPackage.id,
      status: "already_paid",
    };
  }

  const paymentNumber = nextPaymentNumber(clientPackage);
  const totalPayments = Number(clientPackage.total_payments);

  /*
   * If a PaymentIntent for this payment already exists,
   * never create another one.
   */
  if (clientPackage.second_payment_intent_id) {
    const existingPaymentIntent =
      await stripe.paymentIntents.retrieve(
        clientPackage.second_payment_intent_id
      );

    const existingNumber = Number(
      existingPaymentIntent.metadata?.payment_number
    );

    // Only trust it if it belongs to the payment that is due now
    // (old plans stored payment #2 here without a number check).
    if (!existingNumber || existingNumber === paymentNumber) {
      // Stripe says it succeeded but our database has not caught up yet.
      if (existingPaymentIntent.status === "succeeded") {
        await recordPayment(supabaseAdmin, clientPackage, paymentNumber);
        return {
          id: clientPackage.id,
          status: "paid",
          paymentNumber,
        };
      }

      // Do not create a duplicate charge. A failed payment waits for
      // Que to follow up (he is notified by the webhook).
      return {
        id: clientPackage.id,
        status: existingPaymentIntent.status,
        paymentNumber,
      };
    }
  }

  if (!clientPackage.stripe_customer_id) {
    throw new Error(
      `Client package ${clientPackage.id} does not have a Stripe customer ID.`
    );
  }

  if (!clientPackage.next_payment_amount_cents) {
    throw new Error(
      `Client package ${clientPackage.id} does not have a next-payment amount.`
    );
  }

  const paymentMethodId = await getSavedPaymentMethod(
    stripe,
    clientPackage.stripe_customer_id
  );

  const amount = Number(
    clientPackage.next_payment_amount_cents
  );

  let paymentIntent;

  try {
    /*
     * Charge this payment using the card saved
     * during payment #1.
     */
    paymentIntent = await stripe.paymentIntents.create(
      {
        amount,
        currency: "usd",
        customer: clientPackage.stripe_customer_id,
        payment_method: paymentMethodId,
        confirm: true,
        off_session: true,

        description:
          `Get Cha Right Fitness payment ${paymentNumber} of ${totalPayments} - ${clientPackage.package_name}`,

        metadata: {
          supabase_user_id: clientPackage.user_id,
          client_package_id: String(clientPackage.id),
          package_id: String(clientPackage.package_id),
          package_weeks: String(clientPackage.duration_weeks),
          payment_number: String(paymentNumber),
          total_payments: String(totalPayments),
        },
      },
      {
        // Stripe-level duplicate-charge protection.
        idempotencyKey:
          `client-package-${clientPackage.id}-payment-${paymentNumber}`,
      }
    );
  } catch (error) {
    /*
     * Stripe may provide the failed PaymentIntent
     * when a card/payment attempt fails.
     */
    const failedPaymentIntent = error?.payment_intent;

    const failedUpdate = {
      payment_status: `payment_${paymentNumber}_failed`,
      updated_at: new Date().toISOString(),
    };

    if (failedPaymentIntent?.id) {
      failedUpdate.second_payment_intent_id = failedPaymentIntent.id;
    }

    const { error: updateError } = await supabaseAdmin
      .from("client_packages")
      .update(failedUpdate)
      .eq("id", clientPackage.id);

    if (updateError) {
      throw updateError;
    }

    throw error;
  }

  if (paymentIntent.status === "succeeded") {
    await recordPayment(supabaseAdmin, clientPackage, paymentNumber);
  } else {
    /*
     * Store the PaymentIntent immediately.
     * The Stripe webhook also independently
     * processes success/failure.
     */
    const { error: updateError } = await supabaseAdmin
      .from("client_packages")
      .update({
        second_payment_intent_id: paymentIntent.id,
        payment_status: `payment_${paymentNumber}_processing`,
        updated_at: new Date().toISOString(),
      })
      .eq("id", clientPackage.id);

    if (updateError) {
      throw updateError;
    }
  }

  return {
    id: clientPackage.id,
    status: paymentIntent.status,
    paymentNumber,
    paymentIntentId: paymentIntent.id,
  };
}

async function processSecondPayments(request) {
  try {
    /*
     * VERCEL CRON AUTHENTICATION
     *
     * Vercel sends:
     *
     * Authorization: Bearer <CRON_SECRET>
     */
    const authorization =
      request.headers.get("authorization");

    if (!process.env.CRON_SECRET) {
      throw new Error(
        "CRON_SECRET is not configured."
      );
    }

    if (
      authorization !==
      `Bearer ${process.env.CRON_SECRET}`
    ) {
      return Response.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        }
      );
    }

    const stripe = getStripe();
    const supabaseAdmin = getSupabaseAdmin();

    const today = getTodayUTC();

    /*
     * Only retrieve:
     *
     * - active packages
     * - split-payment packages
     * - plans with payment #2 incomplete
     * - plans due today OR overdue
     */
    const {
      data: duePackages,
      error: duePackagesError,
    } = await supabaseAdmin
      .from("client_packages")
      .select(`
        id,
        user_id,
        package_id,
        status,
        stripe_customer_id,
        payment_plan,
        total_payments,
        payments_completed,
        next_payment_date,
        next_payment_amount_cents,
        payment_status,
        second_payment_intent_id,
        coaching_packages (
          name,
          duration_weeks
        )
      `)
      .eq("status", "active")
      .eq("payment_plan", "split")
      .lte("next_payment_date", today);

    if (duePackagesError) {
      throw duePackagesError;
    }

    /*
     * A daily run with nothing due is normal.
     */
    // Keep only plans that still have payments left.
    const stillOwing = (duePackages || []).filter(hasPaymentsRemaining);

    if (!stillOwing.length) {
      return Response.json({
        success: true,
        processed: 0,
        message:
          "No plan payments are currently due.",
      });
    }

    const results = [];

    /*
     * Process clients independently.
     *
     * One failed card should not prevent another
     * client's payment from being processed.
     */
    for (const row of stillOwing) {
      const coachingPackage =
        Array.isArray(row.coaching_packages)
          ? row.coaching_packages[0]
          : row.coaching_packages;

      try {
        const result =
          await processClientPackage({
            stripe,
            supabaseAdmin,

            clientPackage: {
              ...row,

              package_name:
                coachingPackage?.name ||
                "Coaching",

              duration_weeks:
                coachingPackage
                  ?.duration_weeks || "",
            },
          });

        results.push(result);
      } catch (error) {
        console.error(
          `Second payment failed for client package ${row.id}:`,
          error
        );

        results.push({
          id: row.id,
          status: "failed",
          error:
            error?.message ||
            "Payment failed",
        });
      }
    }

    return Response.json({
      success: true,
      processed: results.length,
      results,
    });
  } catch (error) {
    console.error(
      "Second-payment processing error:",
      error
    );

    return Response.json(
      {
        error:
          "Unable to process second payments",
      },
      {
        status: 500,
      }
    );
  }
}

/*
 * Vercel Cron calls the endpoint using GET.
 */
export async function GET(request) {
  return processSecondPayments(request);
}

/*
 * Keep POST available as well.
 *
 * It uses the exact same CRON_SECRET protection,
 * so the processor is not publicly accessible.
 */
export async function POST(request) {
  return processSecondPayments(request);
}
