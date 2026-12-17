import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";

import { getCheckoutPackage } from "../../../lib/packages.js";

/*
 * Live Stripe prices for the 12-week program. Environment variables
 * override them (for example with test-mode prices on a preview).
 * If a price ID is blank, checkout uses the amount below directly.
 */
const PRICE_IDS = {
  "12": process.env.STRIPE_PRICE_12_WEEK_FULL ?? "price_1Unha5Aqc3ss0YxTpA9rK7UQ",
  "12-3pay": process.env.STRIPE_PRICE_12_WEEK_INSTALLMENT ?? "price_1UnhaCAqc3ss0YxT3VNaKHmS",
};

function lineItemFor(pkg) {
  const price = PRICE_IDS[pkg.key];
  if (price) return { price, quantity: 1 };
  return {
    quantity: 1,
    price_data: {
      currency: "usd",
      unit_amount: pkg.installmentCents,
      product_data: { name: pkg.name },
    },
  };
}

const getStripe = () => {
  if (!process.env.STRIPE_SECRET_KEY) {
    throw new Error(
      "STRIPE_SECRET_KEY is not configured."
    );
  }

  return new Stripe(
    process.env.STRIPE_SECRET_KEY
  );
};

const getSupabaseAdmin = () => {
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
};

export async function POST(request) {
  try {
    const stripe = getStripe();
    const supabaseAdmin =
      getSupabaseAdmin();

    const authorization =
      request.headers.get("authorization");

    if (
      !authorization?.startsWith("Bearer ")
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

    const accessToken =
      authorization.replace("Bearer ", "");

    const {
      data: { user },
      error: userError,
    } =
      await supabaseAdmin.auth.getUser(
        accessToken
      );

    if (userError || !user) {
      return Response.json(
        {
          error:
            "Invalid or expired session",
        },
        {
          status: 401,
        }
      );
    }

    const body = await request
      .json()
      .catch(() => ({}));

    // packageKey is "12" (paid in full) or "12-3pay" (3 payments).
    // Older pages sent packageWeeks; 12 still maps to paid in full.
    const selectedPackage = getCheckoutPackage(
      body?.packageKey ?? body?.packageWeeks
    );

    if (!selectedPackage) {
      return Response.json(
        {
          error:
            "Invalid coaching package selected.",
        },
        {
          status: 400,
        }
      );
    }

    const isSplitPayment =
      selectedPackage.totalPayments > 1;

    /*
     * For payment plans we
     * create/reuse a Stripe Customer.
     *
     * This is necessary because later payments
     * will be charged using the saved
     * payment method from payment #1.
     */

    let stripeCustomerId = null;

    if (isSplitPayment) {
      /*
       * First check whether this Supabase
       * user already has a Stripe customer
       * stored on a previous package.
       */

      const {
        data: existingPackage,
        error: existingPackageError,
      } = await supabaseAdmin
        .from("client_packages")
        .select("stripe_customer_id")
        .eq("user_id", user.id)
        .not(
          "stripe_customer_id",
          "is",
          null
        )
        .limit(1)
        .maybeSingle();

      if (existingPackageError) {
        throw existingPackageError;
      }

      stripeCustomerId =
        existingPackage?.stripe_customer_id ||
        null;

      /*
       * If there is no existing Stripe
       * customer, create one.
       */

      if (!stripeCustomerId) {
        const customer =
          await stripe.customers.create({
            email: user.email,

            metadata: {
              supabase_user_id: user.id,
            },
          });

        stripeCustomerId = customer.id;
      }
    }

    const metadata = {
      supabase_user_id: user.id,

      package_id: String(
        selectedPackage.packageId
      ),

      package_weeks: String(
        selectedPackage.weeks
      ),

      package_name:
        selectedPackage.name,

      package_key: selectedPackage.key,

      payment_number: "1",

      total_payments: String(
        selectedPackage.totalPayments
      ),

      total_commitment_cents: String(
        selectedPackage.totalCents
      ),

      installment_cents: String(
        selectedPackage.installmentCents
      ),

      payment_plan:
        isSplitPayment
          ? "split"
          : "paid_in_full",
    };

    const checkoutConfig = {
      mode: "payment",

      line_items: [lineItemFor(selectedPackage)],

      client_reference_id: user.id,

      metadata,

      payment_intent_data: {
        metadata,
      },

      success_url:
        `https://www.getcharightfitness.com/payment-success?session_id={CHECKOUT_SESSION_ID}&package=${selectedPackage.key}`,

      cancel_url:
        `https://www.getcharightfitness.com/checkout?package=${selectedPackage.key}`,

      allow_promotion_codes: true,
    };

    /*
     * SPLIT PAYMENT
     *
     * Attach checkout to the Stripe Customer
     * and tell Stripe to save the payment
     * method for future off-session use.
     */

    if (isSplitPayment) {
      checkoutConfig.customer =
        stripeCustomerId;

      checkoutConfig.payment_intent_data = {
        ...checkoutConfig.payment_intent_data,

        setup_future_usage:
          "off_session",
      };
    } else {
      /*
       * Paid-in-full packages are fully paid
       * during checkout, so no future
       * automatic charge is required.
       */

      checkoutConfig.customer_email =
        user.email;
    }

    const session =
      await stripe.checkout.sessions.create(
        checkoutConfig
      );

    return Response.json({
      url: session.url,
    });
  } catch (error) {
    console.error(
      "Stripe checkout error:",
      error
    );

    return Response.json(
      {
        error:
          "Unable to create checkout session",
      },
      {
        status: 500,
      }
    );
  }
}
