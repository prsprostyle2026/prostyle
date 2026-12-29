"use server";

import { refresh } from "next/cache";
import { writeAudit } from "@/lib/audit";
import { MIN_PASSWORD_LENGTH, USERNAME_RULE, hashPassword, requireDesignsUser, requireUser } from "@/lib/auth";
import { query, withTransaction } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { DESIGN_TITLE_MAX, MAX_WAITING, REVIEW_NOTE_MAX } from "@/lib/recent-design-options";
import { compressPhoto } from "@/lib/recent-designs";
import { IMAGE_TYPES } from "@/lib/tournament-options";
import { readUpload, saveUpload } from "@/lib/uploads";

export type DesignResult = { error: string } | void;

const cleanTitle = (v: unknown) => String(v ?? "").trim().replace(/\s+/g, " ").slice(0, DESIGN_TITLE_MAX);
const isDate = (v: string) => /^20\d\d-\d\d-\d\d$/.test(v) && new Date(`${v}T00:00:00Z`).toJSON()?.startsWith(v) === true;
const GONE = "This design has already been deleted.";

// One photo per call: the page sends several photos one after another.
// A designer's photo waits for staff to approve it.
export async function addDesign(fd: FormData): Promise<DesignResult> {
  const { username: actor, role } = await requireDesignsUser();
  const status = role === "staff" ? "approved" : "pending";
  const deliveredOn = String(fd.get("deliveredOn") ?? "");
  if (!isDate(deliveredOn)) return { error: "Enter the date it was delivered." };
  if (status === "pending") {
    const { rows } = await query<{ n: number }>("SELECT count(*)::int AS n FROM recent_designs WHERE created_by = $1 AND status = 'pending'", [actor]);
    if (rows[0].n >= MAX_WAITING) return { error: `You have ${MAX_WAITING} designs waiting for approval. Add more once staff have checked them.` };
  }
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
      "INSERT INTO recent_designs (image_id, width, height, title, delivered_on, created_by, status) VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id",
      [imageId, small.width, small.height, title, deliveredOn, actor, status],
    );
    await writeAudit(db, { customerId: null, entity: "design", entityId: rows[0].id, action: "created", summary: `Recent design ${status === "pending" ? "sent for approval" : "added"}${title ? `: ${title}` : ""}`, actor });
  });
  refresh();
}

// Staff approve a design, with the name and date as they are on their screen, or reject it with an optional reason.
export async function reviewDesign(id: string, to: { approve: true; title: string; deliveredOn: string } | { approve: false; note: string }): Promise<DesignResult> {
  const actor = await requireUser();
  if (!isUuid(id)) return { error: GONE };
  if (to.approve === true && !isDate(String(to.deliveredOn))) return { error: "Enter the date it was delivered." };
  const found = await withTransaction(async (db) => {
    const { rows } =
      to.approve === true
        ? await db.query<{ title: string }>(
            "UPDATE recent_designs SET status = 'approved', shown = true, review_note = '', title = $2, delivered_on = $3, reviewed_by = $4, reviewed_at = now() WHERE id = $1 RETURNING title",
            [id, cleanTitle(to.title), to.deliveredOn, actor],
          )
        : await db.query<{ title: string }>(
            "UPDATE recent_designs SET status = 'rejected', review_note = $2, reviewed_by = $3, reviewed_at = now() WHERE id = $1 AND status = 'pending' RETURNING title",
            [id, String(to.note ?? "").trim().slice(0, REVIEW_NOTE_MAX), actor],
          );
    if (rows[0]) {
      await writeAudit(db, { customerId: null, entity: "design", entityId: id, action: "updated", summary: `Recent design ${to.approve === true ? "approved" : "rejected"}${rows[0].title ? `: ${rows[0].title}` : ""}`, actor });
    }
    return rows.length > 0;
  });
  if (!found) return { error: "This design has been deleted or already checked. Reload the page." };
  refresh();
}

// A designer changes the name or date of their own design, while it isn't approved. A rejected one goes back for approval.
export async function updateMyDesign(id: string, to: { title: string; deliveredOn: string }): Promise<DesignResult> {
  const { username } = await requireDesignsUser();
  if (!isUuid(id)) return { error: GONE };
  if (!isDate(String(to.deliveredOn))) return { error: "Enter the date it was delivered." };
  const { rowCount } = await query(
    "UPDATE recent_designs SET title = $3, delivered_on = $4, status = 'pending', review_note = '' WHERE id = $1 AND created_by = $2 AND status <> 'approved'",
    [id, username, cleanTitle(to.title), to.deliveredOn],
  );
  if (!rowCount) return { error: "This design has been approved or deleted, so it can't be changed here." };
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

// Deletes the design and its photo for good. Designers can only delete their own, before it's approved.
export async function deleteDesign(id: string): Promise<DesignResult> {
  const { username: actor, role } = await requireDesignsUser();
  if (!isUuid(id)) return { error: GONE };
  const found = await withTransaction(async (db) => {
    const { rows } = await db.query<{ image_id: string; title: string }>(
      "DELETE FROM recent_designs WHERE id = $1 AND ($2 OR (created_by = $3 AND status <> 'approved')) RETURNING image_id, title",
      [id, role === "staff", actor],
    );
    if (!rows[0]) return false;
    await db.query("DELETE FROM uploads WHERE id = $1", [rows[0].image_id]);
    await writeAudit(db, { customerId: null, entity: "design", entityId: id, action: "deleted", summary: `Recent design deleted${rows[0].title ? `: ${rows[0].title}` : ""}`, actor });
    return true;
  });
  if (!found && role !== "staff") return { error: "This design has been approved or deleted, so it can't be deleted here." };
  refresh();
}

export type DesignerFormState = { error?: string; success?: string; username?: string } | undefined;

// Any staff user can create a login for a designer.
export async function addDesigner(_prev: DesignerFormState, fd: FormData): Promise<DesignerFormState> {
  await requireUser();
  const username = String(fd.get("username") ?? "").trim().toLowerCase();
  const password = String(fd.get("password") ?? "");
  if (!USERNAME_RULE.test(username)) return { error: "Username must be 2 to 32 characters: letters, numbers, dot, dash or underscore.", username };
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`, username };
  const { rowCount } = await query("INSERT INTO staff_users (username, password_hash, role) VALUES ($1, $2, 'designer') ON CONFLICT (username) DO NOTHING", [username, await hashPassword(password)]);
  if (!rowCount) return { error: `The username "${username}" is already taken.`, username };
  refresh();
  return { success: `Created ${username}. They sign in at /login and only see their own designs. Share the password with them.` };
}

// Switch a designer's login off or on. Their designs stay as they are.
export async function setDesignerActive(username: string, active: boolean): Promise<DesignResult> {
  await requireUser();
  await query("UPDATE staff_users SET active = $2, updated_at = now() WHERE username = $1 AND role = 'designer'", [String(username), active === true]);
  refresh();
}

export async function resetDesignerPassword(username: string, _prev: DesignerFormState, fd: FormData): Promise<DesignerFormState> {
  await requireUser();
  const password = String(fd.get("password") ?? "");
  if (password.length < MIN_PASSWORD_LENGTH) return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  const { rowCount } = await query("UPDATE staff_users SET password_hash = $2, updated_at = now() WHERE username = $1 AND role = 'designer'", [String(username), await hashPassword(password)]);
  return rowCount ? { success: `New password set for ${username}. Share it with them.` } : { error: "This login no longer exists." };
}
