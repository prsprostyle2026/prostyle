import "server-only";
import sharp from "sharp";
import { query } from "./db";
import { DESIGNS_ON_HOME, MIN_DESIGNS_TO_SHOW } from "./recent-design-options";

export type RecentDesign = {
  id: string;
  src: string;
  width: number;
  height: number;
  title: string;
  deliveredOn: string; // yyyy-mm-dd
  shown: boolean;
  createdBy: string;
  size: number; // stored bytes
};

const SELECT = `SELECT d.id, '/files/' || d.image_id AS src, d.width, d.height, d.title, d.delivered_on::text AS "deliveredOn", d.shown,
                       d.created_by AS "createdBy", u.size
                FROM recent_designs d JOIN uploads u ON u.id = d.image_id`;
const LATEST = "ORDER BY d.delivered_on DESC, d.created_at DESC";

// Everything, for the staff page.
export async function getAllRecentDesigns(): Promise<RecentDesign[]> {
  return (await query<RecentDesign>(`${SELECT} ${LATEST}`)).rows;
}

// The latest ones for the home page, or none while there are too few to fill the section.
export async function getHomeDesigns(): Promise<RecentDesign[]> {
  try {
    const { rows } = await query<RecentDesign>(`${SELECT} WHERE d.shown ${LATEST} LIMIT $1`, [DESIGNS_ON_HOME]);
    return rows.length >= MIN_DESIGNS_TO_SHOW ? rows : [];
  } catch (err) {
    // The home page must still load if the database is down.
    console.error("Could not load recent designs:", err);
    return [];
  }
}

// Every design that isn't hidden, for the public list (/delivered).
export async function getDeliveredDesigns(): Promise<RecentDesign[]> {
  return (await query<RecentDesign>(`${SELECT} WHERE d.shown ${LATEST}`)).rows;
}

// What the public photos need, with the date as "December 2026".
export function toPublicDesign(d: RecentDesign) {
  const when = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(d.deliveredOn));
  return { id: d.id, src: d.src, width: d.width, height: d.height, title: d.title, when };
}

const MAX_SIDE = 1600;

// Shrinks a photo to at most 1600px and saves it as WebP, usually 100 to 300 KB. This also turns it the
// right way up and drops what phones hide in photos, such as where it was taken. Null if it can't be read.
export async function compressPhoto(bytes: Buffer): Promise<{ data: Buffer; width: number; height: number } | null> {
  try {
    const { data, info } = await sharp(bytes, { limitInputPixels: 60_000_000 })
      .rotate()
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#ffffff" })
      .webp({ quality: 80 })
      .toBuffer({ resolveWithObject: true });
    return { data, width: info.width, height: info.height };
  } catch {
    return null;
  }
}
