// Public contact details, shown in the footer and the "Contact us" section of the home page.
export const CONTACT_EMAIL = "prsprostylesportswear@gmail.com";

// 10-digit Indian mobile numbers.
export const CONTACT_PHONES = ["8919305409", "9901427375", "8123277797"];

// "89193 05409" for display, "tel:+918919305409" for links.
export const displayPhone = (n: string) => `${n.slice(0, 5)} ${n.slice(5)}`;
export const telHref = (n: string) => `tel:+91${n}`;

// Factory address, as lines, for the home and About pages.
export const FACTORY_ADDRESS = [
  "CN 83/131, Ground Floor, Ramnaikanahalli, Kathriguppe Road,",
  "Opp. Banashankari Bricks, Bengaluru Urban, Karnataka 562125",
];

// WhatsApp chat for the floating button: a 10-digit Indian mobile, and a wa.me link that starts the message.
export const WHATSAPP_PHONE = CONTACT_PHONES[0];
export const whatsappHref = (text: string) => `https://wa.me/91${WHATSAPP_PHONE}?text=${encodeURIComponent(text)}`;
// The usual first message, naming a design or product when there is one.
export const quoteMessage = (what: string | null) =>
  what ? `Hi Prostyle, I'd like a quote for ${what}.` : "Hi Prostyle, I'd like a quote for custom sportswear.";

// Social media pages, linked from the footer. "#" until the real page addresses are added.
export const INSTAGRAM_URL = "https://www.instagram.com/prostylesportswear_/";
export const FACEBOOK_URL = "#";
