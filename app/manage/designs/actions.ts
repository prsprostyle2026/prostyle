"use server";

import { refresh } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { requireUser } from "@/lib/auth";
import { withTransaction } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { DESIGN_TITLE_MAX } from "@/lib/recent-design-options";
import { compressPhoto } from "@/lib/recent-designs";
import { IMAGE_TYPES } from "@/lib/tournament-options";
import { readUpload, saveUpload } from "@/lib/uploads";

export type DesignResult = { error: string } | void;

const cleanTitle = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, DESIGN_TITLE_MAX);
const isDate = (v: string) => /^20\d\d-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true;
const GONE = "This design has already been deleted.";

// One photo per call: the page sends several photos one after another.
export async function addDesign(fd: FormData): Promise<DesignResult> {
  const actor = await requireUser();
  const deliveredOn = String(fd.get("deliveredOn") ?? "");
  if (!isDate(deliveredOn)) return { error: "Enter the date it was delivered." };
  const photo = await readUpload(fd.get("photo"), "Photo", IMAGE_TYPES);
  if (photo.kind === "error") return { error: photo.error };
  if (photo.kind === "empty") return { error: "Choose a photo." };
  const small = await compressPhoto(photo.bytes);
  if (!small) return { error: "This photo couldn't be read. Try saving it again as a JPG." };
  const title = cleanTitle(fd.get("title"));

  await withTransaction(async (db) => {
    const name = photo.name.replace(/\.\w+$/, "") + ".webp";
    const imageId = await saveUpload(db, "delivered_design", { bytes: small.data, type: "image/webp", name });
    const { rows } = await db.query<{ id: string }>(
      "INSERT INTO recent_designs (image_id, width, height, title, delivered_on, created_by) VALUES ($1, $2, $3, $4, $5, $6) RETURNING id",
      [imageId, small.width, small.height, title, deliveredOn, actor],
    );
    await writeAudit(db, { customerId: null, entity: "design", entityId: rows[0].id, action: "created", summary: `Recent design added${title ? `: ${title}` : ""}`, actor });
  });
  refresh();
}

export async function updateDesign(id: string, to: { title: string; deliveredOn: string; shown: boolean }): Promise<DesignResult> {
  const actor = await requireUser();
  if (!isUuid(id)) return { error: GONE };
  if (!isDate(String(to.deliveredOn))) return { error: "Enter the date it was delivered." };
  const title = cleanTitle(to.title);
  const found = await withTransaction(async (db) => {
    const { rowCount } = await db.query("UPDATE recent_designs SET title = $2, delivered_on = $3, shown = $4 WHERE id = $1", [id, title, to.deliveredOn, to.shown === true]);
    if (rowCount) {
      await writeAudit(db, { customerId: null, entity: "design", entityId: id, action: "updated", summary: `Recent design changed${title ? `: ${title}` : ""}${to.shown === true ? "" : " (hidden)"}`, actor });
    }
    return rowCount;
  });
  if (!found) return { error: GONE };
  refresh();
}

// Deletes the design and its photo for good.
export async function deleteDesign(id: string): Promise<DesignResult> {
  const actor = await requireUser();
  if (!isUuid(id)) return { error: GONE };
  await withTransaction(async (db) => {
    const { rows } = await db.query<{ image_id: string; title: string }>("DELETE FROM recent_designs WHERE id = $1 RETURNING image_id, title", [id]);
    if (!rows[0]) return;
    await db.query("DELETE FROM uploads WHERE id = $1", [rows[0].image_id]);
    await writeAudit(db, { customerId: null, entity: "design", entityId: id, action: "deleted", summary: `Recent design deleted${rows[0].title ? `: ${rows[0].title}` : ""}`, actor });
  });
  refresh();
}
