import { STATES } from "./gst";

// GSTIN helpers that work offline, on the client and the server.
// A GSTIN is 15 characters: 2-digit state code, 10-character PAN, entity number, "Z", check character.

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
const FORMAT = /^[0-9]{2}[A-Z0-9]{13}$/;

export const normalizeGstin = (value: string) => value.replace(/\s+/g, "").toUpperCase();

// "29-KARNATAKA" for a GSTIN starting with 29, as used by the Place of supply field; null if unknown.
export function placeOfSupplyFor(gstin: string): string | null {
  const state = STATES.find(([code]) => code === gstin.slice(0, 2));
  return state ? `${state[0]}-${state[1]}` : null;
}

// Shape and state code only. Cashfree's sandbox test GSTINs don't all have a valid check character.
export const looksLikeGstin = (gstin: string) => FORMAT.test(gstin) && placeOfSupplyFor(gstin) !== null;

// The 15th character is a base-36 checksum of the first 14 (the GSTN algorithm). Catches typos.
export function hasValidChecksum(gstin: string): boolean {
  if (!FORMAT.test(gstin)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const product = CHARS.indexOf(gstin[i]) * (i % 2 ? 2 : 1);
    sum += Math.floor(product / 36) + (product % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36] === gstin[14];
}

// What a lookup returns to the forms.
export type GstinDetails = {
  gstin: string;
  legalName: string;
  tradeName: string;
  address: string;
  placeOfSupply: string | null;
  status: string; // "Active", "Cancelled", "Suspended"...
  taxpayerType: string; // "Regular", "Composition"...
};

export type GstinLookupResult = { ok: true; details: GstinDetails; cached: boolean } | { ok: false; error: string };
