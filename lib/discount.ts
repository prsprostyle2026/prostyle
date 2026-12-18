import { rupees } from "./format";

// Discounts given when a customer pays (Record payment, or the Payment part of a bill). They reduce
// what the customer owes but are not money received, and don't change a bill's total or its GST.

// The most that can be given as discount once `paid` is taken off what is owed.
export const maxDiscount = (owed: number, paid: number) => Math.max(0, Math.round((owed - paid) * 100) / 100);

// A discount can only clear what is owed; it must never be more than that. Returns the problem, or null.
export function discountError(owed: number, paid: number, discount: number): string | null {
  const left = maxDiscount(owed, paid);
  if (discount <= 0 || discount <= left) return null;
  return left > 0
    ? `The discount can't be more than ${rupees(left)}, what is left to pay.`
    : "Nothing is left to pay, so there is nothing to discount.";
}
