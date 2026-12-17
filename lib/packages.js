/*
 * Coaching packages sold through the website checkout.
 *
 * Safe to import in browser code: no secrets here.
 * The checkout API adds Stripe price IDs on the server.
 *
 * Both options are the same 12-week program (coaching_packages.id = 1).
 * The key in the URL (?package=...) picks how the client pays.
 */

export const PROGRAM_NAME = "12-Week Online Strength & Nutrition Rebuild";

// Days between installment payments (about one month).
export const INSTALLMENT_INTERVAL_DAYS = 28;

export const CHECKOUT_PACKAGES = {
  "12": {
    key: "12",
    weeks: 12,
    packageId: 1,
    name: PROGRAM_NAME,
    shortName: "Online Strength & Nutrition Rebuild",
    totalPayments: 1,
    installmentCents: 99700,
    totalCents: 99700,
    todayPrice: 997,
    totalPrice: 997,
    paymentText: "Paid in full",
    priceLabel: "total",
  },
  "12-3pay": {
    key: "12-3pay",
    weeks: 12,
    packageId: 1,
    name: PROGRAM_NAME,
    shortName: "Online Strength & Nutrition Rebuild",
    totalPayments: 3,
    installmentCents: 34900,
    totalCents: 104700,
    todayPrice: 349,
    totalPrice: "1,047",
    paymentText: "$349 today, then $349 in 4 weeks and $349 in 8 weeks",
    priceLabel: "today",
  },
};

export const VALID_PACKAGE_KEYS = Object.keys(CHECKOUT_PACKAGES);

export function getCheckoutPackage(key) {
  return CHECKOUT_PACKAGES[String(key ?? "")] || null;
}
