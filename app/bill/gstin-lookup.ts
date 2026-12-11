"use server";

import { constants, publicEncrypt } from "node:crypto";
import { requireUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { hasValidChecksum, looksLikeGstin, normalizeGstin, placeOfSupplyFor, type GstinDetails, type GstinLookupResult } from "./gstin";

// Looks up a GSTIN with Cashfree's Verify GSTIN API (Secure ID) and returns the details for the customer forms.
// Every call is charged by Cashfree, so results are kept in gstin_lookups and reused for CACHE_DAYS.
//
// Environment (.env.local):
//   CASHFREE_CLIENT_ID, CASHFREE_CLIENT_SECRET  Secure ID API keys (Merchant Dashboard > Developers > API keys)
//   CASHFREE_ENV                                "production" for live lookups; anything else uses the sandbox
//   CASHFREE_PUBLIC_KEY                         PEM public key; only if the Public Key 2FA method is switched on in Cashfree
// Cashfree also requires the calling server's public IPv4 address to be whitelisted, in sandbox and production:
// Merchant Dashboard > Secure ID > Developers > Two-Factor Authentication > IP Whitelist.

const CACHE_DAYS = 30;

type SplitAddress = Partial<Record<"flat_number" | "building_number" | "building_name" | "street" | "location" | "city" | "district" | "state" | "pincode", string>>;

type CashfreeGstin = {
  GSTIN?: string;
  legal_name_of_business?: string;
  trade_name_of_business?: string;
  gst_in_status?: string;
  taxpayer_type?: string;
  principal_place_address?: string;
  principal_place_split_address?: SplitAddress;
  valid?: boolean;
  message?: string;
};

type CashfreeError = { type?: string; code?: string; message?: string };

const isProduction = () => process.env.CASHFREE_ENV === "production";

function toDetails(gstin: string, r: CashfreeGstin): GstinDetails {
  const split = r.principal_place_split_address ?? {};
  const fromParts = [split.flat_number, split.building_number, split.building_name, split.street, split.location, split.city, split.district, split.state, split.pincode]
    .map((p) => p?.trim())
    .filter(Boolean)
    .join(", ");
  return {
    gstin,
    legalName: r.legal_name_of_business?.trim() ?? "",
    tradeName: r.trade_name_of_business?.trim() ?? "",
    address: r.principal_place_address?.replace(/\s+/g, " ").trim() || fromParts,
    placeOfSupply: placeOfSupplyFor(gstin),
    status: r.gst_in_status?.trim() ?? "",
    taxpayerType: r.taxpayer_type?.trim() ?? "",
  };
}

// x-cf-signature: "<client id>.<unix seconds>" RSA-OAEP encrypted with Cashfree's public key, base64.
function signature(clientId: string): string | null {
  const pem = process.env.CASHFREE_PUBLIC_KEY?.replace(/\\n/g, "\n").trim();
  if (!pem) return null;
  const data = Buffer.from(`${clientId}.${Math.floor(Date.now() / 1000)}`);
  return publicEncrypt({ key: pem, padding: constants.RSA_PKCS1_OAEP_PADDING }, data).toString("base64");
}

function errorMessage(status: number, body: CashfreeError): string {
  switch (body.code) {
    case "insufficient_balance":
      return "The Cashfree verification balance is used up. Top it up in the Cashfree dashboard, or enter the details by hand.";
    case "ip_validation_failed":
      return "Cashfree refused this server's IP address. Whitelist it in Cashfree (Secure ID > Developers > Two-Factor Authentication).";
    case "GSTIN_value_invalid":
      return "Cashfree says this GSTIN is not in a valid format.";
  }
  if (status === 401 || body.code?.startsWith("x-client")) return "Cashfree rejected the API keys. Check CASHFREE_CLIENT_ID, CASHFREE_CLIENT_SECRET and CASHFREE_ENV.";
  if (status === 429) return "Too many lookups just now. Wait a minute and try again.";
  // The sandbox holds only Cashfree's test GSTINs and answers 500 for any real one.
  if (!isProduction() && status >= 500) {
    return "Test mode (sandbox) can only look up Cashfree's test GSTINs, such as 29AAICP2912R1ZR. Real GSTINs need live (production) keys.";
  }
  const reason = body.message ? ` Cashfree said: ${body.message} (${status}${body.code ? `, ${body.code}` : ""})` : ` (HTTP ${status})`;
  return `Could not fetch GSTIN details right now.${reason}. Try again, or enter the details by hand.`;
}

export async function lookupGstin(input: string): Promise<GstinLookupResult> {
  const actor = await requireUser();
  const gstin = normalizeGstin(String(input ?? ""));
  if (!looksLikeGstin(gstin)) return { ok: false, error: "Enter a 15-character GSTIN starting with a valid state code." };
  // Live lookups cost money, so don't spend one on a typo. (Sandbox test GSTINs often fail this check.)
  if (isProduction() && !hasValidChecksum(gstin)) return { ok: false, error: "This GSTIN has a typo: its last character doesn't match. Check it and try again." };

  const cached = await query<{ response: CashfreeGstin }>(
    `SELECT response FROM gstin_lookups WHERE gstin = $1 AND fetched_at > now() - make_interval(days => $2)`,
    [gstin, CACHE_DAYS],
  );
  if (cached.rows[0]) return { ok: true, details: toDetails(gstin, cached.rows[0].response), cached: true };

  const clientId = process.env.CASHFREE_CLIENT_ID;
  const clientSecret = process.env.CASHFREE_CLIENT_SECRET;
  if (!clientId || !clientSecret) return { ok: false, error: "GSTIN lookup isn't set up yet (Cashfree API keys are missing)." };

  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    "x-client-id": clientId,
    "x-client-secret": clientSecret,
  };
  try {
    const sig = signature(clientId);
    if (sig) headers["x-cf-signature"] = sig;
  } catch (err) {
    console.error("Cashfree signature failed; check CASHFREE_PUBLIC_KEY", err);
    return { ok: false, error: "CASHFREE_PUBLIC_KEY is not a valid public key." };
  }

  const base = isProduction() ? "https://api.cashfree.com" : "https://sandbox.cashfree.com";
  let res: Response;
  try {
    res = await fetch(`${base}/verification/gstin`, {
      method: "POST",
      headers,
      body: JSON.stringify({ GSTIN: gstin }),
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });
  } catch (err) {
    console.error("Cashfree GSTIN lookup failed", err);
    return { ok: false, error: "Could not reach Cashfree. Check the connection and try again." };
  }

  const body = (await res.json().catch(() => ({}))) as CashfreeGstin & CashfreeError;
  if (!res.ok) {
    console.error(`Cashfree GSTIN lookup: HTTP ${res.status}`, body.code, body.message);
    return { ok: false, error: errorMessage(res.status, body) };
  }
  if (!body.valid) return { ok: false, error: "No GST registration was found for this GSTIN." };

  await query(
    `INSERT INTO gstin_lookups (gstin, response, fetched_by) VALUES ($1, $2, $3)
     ON CONFLICT (gstin) DO UPDATE SET response = EXCLUDED.response, fetched_by = EXCLUDED.fetched_by, fetched_at = now()`,
    [gstin, body, actor],
  );
  return { ok: true, details: toDetails(gstin, body), cached: false };
}
