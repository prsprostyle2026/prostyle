// Ready-made jersey designs from the Prostyle catalogue (prostyle catalogue.pdf), shown at /designs.
// Each image is in public/designs/NN.jpg and shows the front and back of one design.
// To add designs, put the next numbers there (e.g. 51.jpg) raise DESIGN_COUNT, and add its colours to COLOURS_OF.
export const DESIGN_COUNT = 50;
export const DESIGN_IMAGE = { width: 960, height: 474 };

export const DESIGN_COLOURS = ["Red", "Orange", "Yellow", "Green", "Blue", "Pink", "Black", "Grey", "White"] as const;
export type DesignColour = (typeof DESIGN_COLOURS)[number];
export type Design = { no: string; src: string; colours: DesignColour[] };

// The main colours of each design, for the filter at /designs (sleeves and collars aren't counted).
// R red, O orange, Y yellow, G green, B blue, P pink, K black, S grey, W white. Add one entry for each new design.
const COLOURS_OF = [
  "B", "WSO", "Y", "WYB", "Y", "K", "RK", "OW", "BW", "BW",
  "BO", "WBR", "BWO", "YG", "B", "GW", "RO", "WKB", "P", "GBY",
  "WSB", "S", "PB", "BG", "BS", "WB", "G", "WK", "ROY", "BW",
  "WB", "KB", "KO", "YW", "B", "WR", "B", "KO", "BW", "PKW",
  "K", "B", "OR", "Y", "GY", "GW", "SRK", "BP", "KY", "B",
];
const LETTERS: Record<string, DesignColour> = { R: "Red", O: "Orange", Y: "Yellow", G: "Green", B: "Blue", P: "Pink", K: "Black", S: "Grey", W: "White" };

export const DESIGNS: Design[] = Array.from({ length: DESIGN_COUNT }, (_, i) => {
  const no = String(i + 1).padStart(2, "0");
  return { no, src: `/designs/${no}.jpg`, colours: [...(COLOURS_OF[i] ?? "")].map((c) => LETTERS[c]) };
});

export const isDesignNo = (v: unknown): v is string => typeof v === "string" && DESIGNS.some((d) => d.no === v);

// Printed on every catalogue page.
export const DESIGN_TERMS =
  "Sublimation fabric colours and pre-dyed fabric colours may not match 100%. Mock-ups are for reference only and are not the original product.";
