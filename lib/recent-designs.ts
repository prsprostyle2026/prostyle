import "server-only";
import sharp from "sharp";
import { query } from "./db";
import { DESIGNS_ON_HOME, MIN_DESIGNS_TO_SHOW, type DesignStatus } from "./recent-design-options";

export type RecentDesign = {
  id: string;
  src: string;
  width: number;
  height: number;
  title: string;
  deliveredOn: string; // yyyy-mm-dd
  shown: boolean;
  status: DesignStatus;
  reviewNote: string; // why it was rejected
  createdBy: string;
  size: number; // stored bytes
};

const SELECT = `SELECT d.id, '/files/' || d.image_id AS src, d.width, d.height, d.title, d.delivered_on::text AS "deliveredOn", d.shown, d.status, d.review_note AS "reviewNote",
                       d.created_by AS "createdBy", u.size
                FROM recent_designs d JOIN uploads u ON u.id = d.image_id`;
const PUBLIC = "WHERE d.shown AND d.status = 'approved'";
const LATEST = "ORDER BY d.delivered_on DESC, d.created_at DESC";

// Everything, for the staff page.
export async function getAllRecentDesigns(): Promise<RecentDesign[]> {
  return (await query<RecentDesign>(`${SELECT} ${LATEST}`)).rows;
}

// One designer's own, for their page.
export async function getDesignsBy(username: string): Promise<RecentDesign[]> {
  return (await query<RecentDesign>(`${SELECT} WHERE d.created_by = $1 ORDER BY d.created_at DESC`, [username])).rows;
}

// Who may open a design's photo: everyone once it's approved, until then only staff and the designer who added it.
export async function designPhotoAccess(fileId: string): Promise<{ approved: boolean; createdBy: string } | null> {
  const { rows } = await query<{ approved: boolean; createdBy: string }>(
    `SELECT status = 'approved' AS approved, created_by AS "createdBy" FROM recent_designs WHERE image_id = $1`,
    [fileId],
  );
  return rows[0] ?? null;
}

export type DesignerLogin = { username: string; active: boolean; added: string; designs: number };

// Designer logins, for the staff designs page.
export async function getDesignerLogins(): Promise<DesignerLogin[]> {
  const { rows } = await query<DesignerLogin>(
    `SELECT u.username, u.active, to_char(u.created_at AT TIME ZONE 'Asia/Kolkata', 'DD Mon YYYY') AS added,
            (SELECT count(*)::int FROM recent_designs d WHERE d.created_by = u.username) AS designs
     FROM staff_users u WHERE u.role = 'designer' ORDER BY u.username`,
  );
  return rows;
}

// The latest ones for the home page, or none while there are too few to fill the section.
export async function getHomeDesigns(): Promise<RecentDesign[]> {
  try {
    const { rows } = await query<RecentDesign>(`${SELECT} ${PUBLIC} ${LATEST} LIMIT $1`, [DESIGNS_ON_HOME]);
    return rows.length >= MIN_DESIGNS_TO_SHOW ? rows : [];
  } catch (err) {
    // The home page must still load if the database is down.
    console.error("Could not load recent designs:", err);
    return [];
  }
}

// Every approved design that isn't hidden, for the public list (/delivered).
export async function getDeliveredDesigns(): Promise<RecentDesign[]> {
  return (await query<RecentDesign>(`${SELECT} ${PUBLIC} ${LATEST}`)).rows;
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
