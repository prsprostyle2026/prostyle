import "server-only";
import type { PoolClient } from "./db";
import { MAX_FILE_BYTES, fileSizeLabel } from "./tournament-options";

export type UploadKind = "tournament_banner" | "upi_qr" | "aadhaar" | "player_photo" | "payment_proof" | "company_id_card" | "team_logo" | "sponsor_logo" | "delivered_design" | "enquiry_file";

// Files anyone may see (a delivered design only once it's approved: see app/files/[id]/route.ts). Aadhaar cards, company ID cards, player photos, payment screenshots and enquiry files are only served to signed-in staff.
export const PUBLIC_UPLOAD_KINDS: UploadKind[] = ["tournament_banner", "upi_qr", "team_logo", "sponsor_logo", "delivered_design"];

// Work out the real file type from its first bytes, so a renamed file can't pretend to be an image.
function sniff(bytes: Buffer): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "image/png";
  if (bytes.length >= 12 && bytes.toString("ascii", 0, 4) === "RIFF" && bytes.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (bytes.length >= 5 && bytes.toString("ascii", 0, 5) === "%PDF-") return "application/pdf";
  return null;
}

export type CheckedFile = { bytes: Buffer; type: string; name: string };
export type FileCheck = { kind: "empty" } | { kind: "error"; error: string } | ({ kind: "file" } & CheckedFile);

// Checks an uploaded file. `label` is used in error messages, e.g. "Aadhaar card".
export async function readUpload(value: FormDataEntryValue | null, label: string, allowed: readonly string[]): Promise<FileCheck> {
  if (!(value instanceof File) || value.size === 0) return { kind: "empty" };
  if (value.size > MAX_FILE_BYTES) {
    return { kind: "error", error: `${label} is too big (${fileSizeLabel(value.size)}). The limit is ${fileSizeLabel(MAX_FILE_BYTES)}.` };
  }
  const bytes = Buffer.from(await value.arrayBuffer());
  const type = sniff(bytes);
  if (!type || !allowed.includes(type)) {
    const kinds = allowed.includes("application/pdf") ? "a photo (JPG, PNG or WebP) or a PDF" : "a photo (JPG, PNG or WebP)";
    return { kind: "error", error: `${label} must be ${kinds}.` };
  }
  return { kind: "file", bytes, type, name: value.name.slice(0, 200) };
}

export async function saveUpload(db: PoolClient, kind: UploadKind, file: CheckedFile) {
  const { rows } = await db.query<{ id: string }>(
    "INSERT INTO uploads (kind, content_type, file_name, size, data) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    [kind, file.type, file.name, file.bytes.length, file.bytes],
  );
  return rows[0].id;
}

export const uploadUrl = (id: string | null) => (id ? `/files/${id}` : null);
