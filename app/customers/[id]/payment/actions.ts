"use server";

import { redirect } from "next/navigation";
import { diff, writeAudit } from "@/lib/audit";
import { receiptNumber } from "@/lib/documents";
import { requireUser } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { balanceLabel, rupees } from "@/lib/format";
import { isPaymentMethod } from "@/lib/payment-methods";
import { isReceiver } from "@/lib/receivers";

export type PaymentState = { error?: string; values?: Record<string, string> } | undefined;

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Reads and checks the payment form. Returns the cleaned values, or an error to show.
function readPaymentForm(formData: FormData) {
  const values = {
    amount: String(formData.get("amount") ?? "").trim(),
    discount: String(formData.get("discount") ?? "").trim(),
    paidOn: String(formData.get("paidOn") ?? ""),
    method: String(formData.get("method") ?? ""),
    receivedBy: String(formData.get("receivedBy") ?? ""),
    note: String(formData.get("note") ?? "").trim().slice(0, 500),
  };
  const amount = Math.round(Number(values.amount) * 100) / 100;
  const discount = Math.round(Number(values.discount) * 100) / 100; // blank = no discount
  const fail = (error: string) => ({ ok: false as const, state: { error, values } });

  if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e10) return fail("Enter an amount greater than zero.");
  if (!Number.isFinite(discount) || discount < 0 || discount >= 1e10) return fail("Enter a discount of zero or more.");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(values.paidOn)) return fail("Enter the payment date.");
  if (!isPaymentMethod(values.method)) return fail("Choose how they paid.");
  if (!isReceiver(values.receivedBy)) return fail("Choose who received the payment.");
  return { ok: true as const, values, amount, discount };
}

// A discount can only clear what is owed; it must never leave the customer in credit.
// `owed` is the balance without this payment.
function discountError(owed: number, amount: number, discount: number) {
  const left = Math.max(0, Math.round((owed - amount) * 100) / 100);
  if (discount <= left) return null;
  return left > 0
    ? `The discount can't be more than ${rupees(left)}, what is left after this payment.`
    : "Nothing is left to discount after this payment.";
}

export async function recordPayment(customerId: string, _prev: PaymentState, formData: FormData): Promise<PaymentState> {
  const actor = await requireUser();
  if (!UUID_RE.test(customerId)) return { error: "This customer no longer exists." };
  const form = readPaymentForm(formData);
  if (!form.ok) return form.state;
  const { values, amount, discount } = form;

  const result = await withTransaction(async (db): Promise<{ id: string } | { error: string }> => {
    // Same lock as saving a bill, so balances stay consistent.
    const found = await db.query<{ name: string }>("SELECT name FROM customers WHERE id = $1 FOR UPDATE", [customerId]);
    if (!found.rows[0]) return { error: "This customer no longer exists." };
    if (discount > 0) {
      const before = await db.query<{ pending: string }>("SELECT pending FROM customer_balances WHERE customer_id = $1", [customerId]);
      const error = discountError(Number(before.rows[0].pending), amount, discount);
      if (error) return { error };
    }
    const inserted = await db.query<{ id: string }>(
      `INSERT INTO customer_payments (customer_id, amount, paid_on, method, note, created_by, received_by, discount)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
      [customerId, amount, values.paidOn, values.method, values.note, actor, values.receivedBy, discount],
    );
    const { rows } = await db.query<{ pending: string }>(
      "SELECT pending FROM customer_balances WHERE customer_id = $1",
      [customerId],
    );
    await writeAudit(db, {
      customerId,
      entity: "payment",
      entityId: inserted.rows[0].id,
      action: "created",
      summary: `Payment of ${rupees(amount)} by ${values.method}${discount > 0 ? ` with ${rupees(discount)} discount` : ""}, received by ${values.receivedBy}${values.note ? ` (${values.note})` : ""}; balance now ${balanceLabel(Number(rows[0].pending))}`,
      actor,
    });
    return { id: inserted.rows[0].id };
  });
  if ("error" in result) return { error: result.error, values };

  // Open the receipt so it can be shared with the customer.
  redirect(`/payments/${result.id}?saved=1`);
}

// Correct a payment's amount, discount, date, method, receiver or note. Cancelled payments can't be edited.
export async function updatePayment(paymentId: string, _prev: PaymentState, formData: FormData): Promise<PaymentState> {
  const actor = await requireUser();
  if (!UUID_RE.test(paymentId)) return { error: "This payment no longer exists." };
  const form = readPaymentForm(formData);
  if (!form.ok) return form.state;
  const { values, amount, discount } = form;

  const error = await withTransaction(async (db) => {
    const owner = await db.query<{ customer_id: string }>("SELECT customer_id FROM customer_payments WHERE id = $1", [paymentId]);
    if (!owner.rows[0]) return "This payment no longer exists.";
    const customerId = owner.rows[0].customer_id;
    // Same lock order as recording a payment or saving a bill: customer first, then the payment.
    await db.query("SELECT 1 FROM customers WHERE id = $1 FOR UPDATE", [customerId]);
    const { rows } = await db.query<{ amount: string; discount: string; paid_on: string; method: string; received_by: string | null; note: string; voided_at: Date | null }>(
      `SELECT amount, discount, to_char(paid_on, 'YYYY-MM-DD') AS paid_on, method, received_by, note, voided_at
       FROM customer_payments WHERE id = $1 FOR UPDATE`,
      [paymentId],
    );
    const p = rows[0];
    if (!p) return "This payment no longer exists.";
    if (p.voided_at) return "This payment was cancelled, so it can't be edited.";

    // Only checked when the edit settles more than before, so an older payment can still be
    // corrected after the balance has moved on.
    const oldAmount = Number(p.amount), oldDiscount = Number(p.discount);
    if (discount > 0 && (discount > oldDiscount || amount + discount > oldAmount + oldDiscount)) {
      const now = await db.query<{ pending: string }>("SELECT pending FROM customer_balances WHERE customer_id = $1", [customerId]);
      const invalid = discountError(Number(now.rows[0].pending) + oldAmount + oldDiscount, amount, discount);
      if (invalid) return invalid;
    }

    const before = { amount: rupees(oldAmount), discount: rupees(oldDiscount), paidOn: p.paid_on, method: p.method, receivedBy: p.received_by ?? "", note: p.note };
    const after = { amount: rupees(amount), discount: rupees(discount), paidOn: values.paidOn, method: values.method, receivedBy: values.receivedBy, note: values.note };
    const changes = diff(before, after, { amount: "Amount", discount: "Discount", paidOn: "Paid on", method: "Method", receivedBy: "Received by", note: "Note" });
    if (!changes) return null; // nothing changed

    await db.query(
      "UPDATE customer_payments SET amount = $2, paid_on = $3, method = $4, received_by = $5, note = $6, discount = $7 WHERE id = $1",
      [paymentId, amount, values.paidOn, values.method, values.receivedBy, values.note, discount],
    );
    const bal = await db.query<{ pending: string }>("SELECT pending FROM customer_balances WHERE customer_id = $1", [customerId]);
    await writeAudit(db, {
      customerId,
      entity: "payment",
      entityId: paymentId,
      action: "updated",
      summary: `Payment ${receiptNumber(paymentId)} edited (${Object.keys(changes).join(", ").toLowerCase()}); balance now ${balanceLabel(Number(bal.rows[0].pending))}`,
      changes,
      actor,
    });
    return null;
  });
  if (error) return { error, values };
  redirect(`/payments/${paymentId}?saved=1`);
}

export type VoidPaymentState = { error?: string } | undefined;

// Cancel a payment recorded by mistake. It stays on record, marked cancelled, and stops
// counting toward the balance.
export async function voidPayment(paymentId: string, _prev: VoidPaymentState, formData: FormData): Promise<VoidPaymentState> {
  const actor = await requireUser();
  const reason = String(formData.get("reason") ?? "").trim().slice(0, 300);
  if (reason.length < 3) return { error: "Give a reason (at least 3 characters)." };
  if (!UUID_RE.test(paymentId)) return { error: "This payment no longer exists." };

  const error = await withTransaction(async (db) => {
    const { rows } = await db.query<{ customer_id: string; amount: string; discount: string; method: string; received_by: string | null; voided_at: Date | null }>(
      "SELECT customer_id, amount, discount, method, received_by, voided_at FROM customer_payments WHERE id = $1 FOR UPDATE",
      [paymentId],
    );
    const p = rows[0];
    if (!p) return "This payment no longer exists.";
    if (p.voided_at) return "This payment is already cancelled.";
    await db.query(
      "UPDATE customer_payments SET voided_at = now(), voided_by = $2, void_reason = $3 WHERE id = $1",
      [paymentId, actor, reason],
    );
    await writeAudit(db, {
      customerId: p.customer_id,
      entity: "payment",
      entityId: paymentId,
      action: "voided",
      summary: `Payment of ${rupees(Number(p.amount))} by ${p.method}${Number(p.discount) > 0 ? ` with ${rupees(Number(p.discount))} discount` : ""}${p.received_by ? `, received by ${p.received_by}` : ""} cancelled: ${reason}`,
      actor,
    });
    return null;
  });
  if (error) return { error };
  // Reload the receipt so it shows as cancelled.
  redirect(`/payments/${paymentId}`);
}
