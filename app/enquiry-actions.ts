"use server";

import { isValidPhone } from "@/app/bill/phone";
import { ALL_PRODUCTS } from "@/lib/catalog";
import { query, withTransaction } from "@/lib/db";
import { ENQUIRY_FILES_PER_DAY, LIMITS, MAX_ENQUIRY_FILES, OTHER_PRODUCT } from "@/lib/enquiry-options";
import { AADHAAR_TYPES as FILE_TYPES } from "@/lib/tournament-options";
import { readUpload, saveUpload, type CheckedFile } from "@/lib/uploads";

export type EnquiryState =
  | { ok: true; name: string; values: Record<string, string>; files: number }
  | { ok: false; error: string; values: Record<string, string> }
  | undefined;

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PRODUCT_NAMES = new Set([...ALL_PRODUCTS.map((p) => p.name), OTHER_PRODUCT]);

// Saves a wholesale enquiry from the public home page (/). Staff see it at /enquiries.
export async function submitEnquiry(_prev: EnquiryState, formData: FormData): Promise<EnquiryState> {
  const get = (k: string, max: number) => String(formData.get(k) ?? "").trim().slice(0, max);
  const values = {
    name: get("name", LIMITS.name),
    phone: get("phone", 20),
    email: get("email", LIMITS.email),
    organisation: get("organisation", LIMITS.organisation),
    product: get("product", LIMITS.product),
    quantity: get("quantity", 10),
    message: get("message", LIMITS.message),
  };

  // Hidden "website" field: people never see it, bots fill it in. Pretend it worked.
  if (String(formData.get("website") ?? "") !== "") return { ok: true, name: values.name, values, files: 0 };

  const fail = (error: string): EnquiryState => ({ ok: false, error, values });
  if (!values.name) return fail("Please enter your name.");
  if (!isValidPhone(values.phone)) return fail("Please enter a valid 10-digit mobile number.");
  if (values.email && !EMAIL_RE.test(values.email)) return fail("Please check the email address, or leave it blank.");
  if (values.product && !PRODUCT_NAMES.has(values.product)) return fail("Please choose a product from the list.");
  const quantity = values.quantity === "" ? null : Number(values.quantity);
  if (quantity !== null && !(Number.isInteger(quantity) && quantity >= 1 && quantity <= 1_000_000)) {
    return fail("Enter the quantity as a whole number, or leave it blank.");
  }

  const files: CheckedFile[] = [];
  for (const f of formData.getAll("files").slice(0, MAX_ENQUIRY_FILES)) {
    const checked = await readUpload(f, f instanceof File && f.name ? f.name.slice(0, 60) : "The file", FILE_TYPES);
    if (checked.kind === "error") return fail(checked.error);
    if (checked.kind === "file") files.push(checked);
  }

  try {
    if (files.length) {
      const { rows } = await query<{ n: number }>("SELECT count(*)::int AS n FROM uploads WHERE kind = 'enquiry_file' AND created_at > now() - interval '1 day'");
      if (rows[0].n + files.length > ENQUIRY_FILES_PER_DAY) return fail("We can't take files here right now. Remove them and send the enquiry, then share them on WhatsApp.");
    }
    await withTransaction(async (db) => {
      const fileIds: string[] = [];
      for (const f of files) fileIds.push(await saveUpload(db, "enquiry_file", f));
      await db.query(
        `INSERT INTO enquiries (name, phone, email, organisation, product, quantity, message, file_ids)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
        [values.name, values.phone, values.email, values.organisation, values.product, quantity, values.message, fileIds],
      );
    });
  } catch (err) {
    console.error("enquiry save failed", err);
    return fail("Sorry, something went wrong. Please try again, or call us.");
  }
  return { ok: true, name: values.name, values, files: files.length };
}
