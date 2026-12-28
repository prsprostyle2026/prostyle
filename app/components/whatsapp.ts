// Browser helpers for messages staff send to customers on WhatsApp.
import { isValidPhone, phoneKey } from "@/app/bill/phone";

// Addresses only this computer or network can open: a link to them is no use to a customer.
const LOCAL_RE = /^https?:\/\/(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[)/;

// The live site's address (SITE_URL, else the address staff are using), or null when it isn't known.
export const publicBase = (siteUrl: string) => [siteUrl, window.location.origin].find((u) => !LOCAL_RE.test(u)) ?? null;

// Opens WhatsApp with the message filled in; staff check it and tap send there.
// Without a valid number, WhatsApp asks which contact to send it to.
export function openWhatsApp(phone: string, text: string) {
  const to = isValidPhone(phone) ? `91${phoneKey(phone)}` : "";
  window.open(`https://wa.me/${to}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
}
