import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { isUuid } from "./documents";

// Private links customers open without signing in: /b/<token>. The token is the document's id plus a
// signature made with AUTH_SECRET, so it can't be guessed, even by someone who knows the id, and nothing
// extra is stored. Changing AUTH_SECRET stops every link sent before from working.

const ID_BYTES = 16;
const SIGNATURE_BYTES = 16;

function sign(id: Buffer): Buffer {
  const secret = process.env.AUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("AUTH_SECRET is missing or too short. Set it in .env.local.");
  return createHmac("sha256", secret).update("bill-link:").update(id).digest().subarray(0, SIGNATURE_BYTES);
}

export function billLinkPath(docId: string): string {
  if (!isUuid(docId)) throw new Error("Not a document id");
  const id = Buffer.from(docId.replace(/-/g, ""), "hex");
  return `/b/${Buffer.concat([id, sign(id)]).toString("base64url")}`;
}

// The document id a link is for, or null if the link isn't genuine.
export function docIdFromToken(token: string): string | null {
  if (!/^[A-Za-z0-9_-]{43}$/.test(token)) return null;
  const bytes = Buffer.from(token, "base64url");
  const id = bytes.subarray(0, ID_BYTES);
  if (!timingSafeEqual(bytes.subarray(ID_BYTES), sign(id))) return null;
  return id.toString("hex").replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5");
}
