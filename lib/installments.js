import { INSTALLMENT_INTERVAL_DAYS } from "./packages.js";

/*
 * Payment-plan bookkeeping shared by the daily payment job
 * and the Stripe webhook.
 *
 * A plan has total_payments payments. Payment #1 is taken at
 * checkout. Each later payment is charged by the daily job on
 * next_payment_date using the card saved at checkout.
 *
 * second_payment_intent_id holds the PaymentIntent of the
 * payment currently being collected (the name is kept from the
 * original two-payment version, so no database change is needed).
 */

function addDays(dateString, days) {
  const d = new Date(`${dateString}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** The payment number that is due next, e.g. 2 after the first payment. */
export function nextPaymentNumber(clientPackage) {
  return Number(clientPackage.payments_completed || 0) + 1;
}

/** True while payments are still owed on the plan. */
export function hasPaymentsRemaining(clientPackage) {
  return (
    Number(clientPackage.payments_completed || 0) <
    Number(clientPackage.total_payments || 1)
  );
}

/**
 * The client_packages update to save once payment number `paidNumber`
 * has succeeded. Returns null if that payment was already recorded,
 * so repeated webhooks or job runs change nothing.
 */
export function updateAfterPayment(clientPackage, paidNumber, today) {
  const completed = Number(clientPackage.payments_completed || 0);
  const total = Number(clientPackage.total_payments || 1);

  if (paidNumber <= completed) return null;

  const update = {
    payments_completed: paidNumber,
    second_payment_intent_id: null,
    updated_at: new Date().toISOString(),
  };

  if (paidNumber >= total) {
    update.payment_status = "paid_in_full";
    update.next_payment_date = null;
    update.next_payment_amount_cents = null;
  } else {
    // Keep a steady schedule from the planned date, even if a
    // payment was retried a few days late.
    const base = clientPackage.next_payment_date || today;
    update.payment_status = `payment_${paidNumber}_paid`;
    update.next_payment_date = addDays(base, INSTALLMENT_INTERVAL_DAYS);
  }

  return update;
}

export { addDays };
