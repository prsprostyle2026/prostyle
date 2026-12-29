// A page of its own for each product (/products/<slug>), so people searching for one product can find it.
// The photo, fabrics, sizes and options come from lib/catalog.ts; only the wording is here.
export type ProductPage = { code: string; slug: string; title: string; about: string };

export const PRODUCT_PAGES: ProductPage[] = [
  { code: "PS-CJ", slug: "cricket-jerseys", title: "Custom Cricket Jerseys", about: "Kit out your whole side, from a weekend team to a corporate league. Every jersey can carry its own player name and number, with your team badge and sponsor logos printed into the fabric. Order matching trousers to complete the kit." },
  { code: "PS-FJ", slug: "football-jerseys", title: "Custom Football Jerseys", about: "Match jerseys in your club colours, with each player's name and number. Choose a V-neck or round neck, and add matching shorts so the team walks out in one kit." },
  { code: "PS-KB", slug: "kabaddi-jerseys", title: "Custom Kabaddi Jerseys", about: "Kabaddi is all grip and contact, so the cut is short and close to the body. Pick sleeveless or half sleeve, in stretchy or breathable fabric, with matching shorts in the same design." },
  { code: "PS-VB", slug: "volleyball-jerseys", title: "Custom Volleyball Jerseys", about: "Jerseys that leave the arms free for serves, sets and spikes. Choose sleeveless or half sleeve, with clear numbers front and back and shorts to match." },
  { code: "PS-BB", slug: "basketball-jerseys", title: "Custom Basketball Jerseys", about: "A longer, looser sleeveless jersey with large numbers front and back. Ask us for a reversible version if you want home and away colours in one, and add matching shorts." },
  { code: "PS-RN", slug: "round-neck-t-shirts", title: "Custom Round Neck T-Shirts", about: "The simplest way to put a design on a group: events, marathons, college fests, company days and promotions. The print can cover the whole t-shirt, front, back and sleeves." },
  { code: "PS-PL", slug: "polo-t-shirts", title: "Custom Polo T-Shirts", about: "A smart choice for company uniforms, clubs and staff at events. Your logo goes on the chest, and the body can be plain, patterned or in your brand colours." },
  { code: "PS-VN", slug: "v-neck-t-shirts", title: "Custom V-Neck T-Shirts", about: "A sportier neckline for gyms, clubs and fan wear. Choose slim or regular fit and half or full sleeves, in any design." },
  { code: "PS-FS", slug: "full-sleeve-t-shirts", title: "Custom Full Sleeve Sports T-Shirts", about: "Long sleeves for sun, early mornings and winter training. Popular for cycling and running groups, with thumb holes and a zip or round neck if you want them." },
  { code: "PS-SH", slug: "sports-shorts", title: "Custom Sports Shorts", about: "Shorts made to match your jersey, in the same colours and pattern. Add side pockets, a drawcord or a side panel in team colours." },
  { code: "PS-TP", slug: "track-pants", title: "Custom Track Pants", about: "Finish the kit for training, travel and warm-ups. Choose a straight or tapered leg, zip pockets, and a side panel in your team colours." },
  { code: "SU-HT", slug: "school-house-t-shirts", title: "School House T-Shirts", about: "One design in each of your house colours, with the school crest on the chest and the house name on the back. Sublimated, or in cotton if you prefer." },
  { code: "SU-PE", slug: "school-sports-uniforms", title: "School PT & Sports Uniforms", about: "A matching t-shirt with shorts or track pants for PT days, in your school colours with the crest. House colour panels can be added so each house is easy to spot." },
  { code: "SU-TS", slug: "school-track-suits", title: "School Track Suits", about: "A full-zip jacket and track pants for cold mornings, sports meets and trips, with the school name on the back." },
  { code: "SU-SS", slug: "school-shirts", title: "School Uniform Shirts", about: "Everyday uniform shirts in white, a solid colour or your school's checks, with half or full sleeves and the school logo on the pocket." },
  { code: "SU-TR", slug: "school-trousers", title: "School Uniform Trousers", about: "Full and half pants in hard-wearing uniform fabrics, with an elastic or belt waist to suit younger and older students." },
  { code: "SU-SK", slug: "school-skirts-pinafores", title: "School Skirts & Pinafores", about: "Pleated skirts and pinafores in your school's colour or checks. Choose box or knife pleats, with an adjustable waist." },
];

export const productPath = (code: string) => {
  const page = PRODUCT_PAGES.find((p) => p.code === code);
  return page ? `/products/${page.slug}` : "/products";
};
