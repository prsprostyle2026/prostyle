import { isSharedAuctionPhoto } from "@/lib/auction";
import { getSessionUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { designPhotoAccess } from "@/lib/recent-designs";
import { isUuid } from "@/lib/documents";
import { canSeeRegistrationFile } from "@/lib/tournament-users";
import { PUBLIC_UPLOAD_KINDS, type UploadKind } from "@/lib/uploads";

// GET /files/<id>: an uploaded file. Tournament banners and UPI QR codes are public;
// Aadhaar cards, player photos and payment screenshots are only sent to signed-in staff, and to
// tournament users for registrations in the tournaments they have been given. Photos of players in an
// auction the organiser has shared (live page or owners' phones) can be seen by anyone following it.
export async function GET(_req: Request, ctx: RouteContext<"/files/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const { rows } = await query<{ kind: UploadKind; content_type: string; data: Buffer }>(
    "SELECT kind, content_type, data FROM uploads WHERE id = $1",
    [id],
  );
  const file = rows[0];
  if (!file) return new Response("Not found", { status: 404 });

  // A design's photo is public once staff approve it.
  const design = file.kind === "delivered_design" ? await designPhotoAccess(id) : null;
  const isPublic = PUBLIC_UPLOAD_KINDS.includes(file.kind) && (file.kind !== "delivered_design" || design?.approved === true);
  // Same answer for "doesn't exist" and "not allowed", so private file ids can't be probed.
  const shared = file.kind === "player_photo" && (await isSharedAuctionPhoto(id));
  if (!isPublic && !shared) {
    const user = await getSessionUser();
    const allowed = user?.role === "staff" || (user?.role === "tournament" && (await canSeeRegistrationFile(user.id, id))) ||
      (user?.role === "designer" && design?.createdBy === user.username);
    if (!allowed) return new Response("Not found", { status: 404 });
  }

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.content_type,
      "Content-Length": String(file.data.length),
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      // Player photos are kept by the browser for a while, so the auction page doesn't load them all again after each player.
      // Files never change (a new upload gets a new id), so public ones can be cached for good.
      "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : file.kind === "player_photo" ? "private, max-age=600" : "private, no-store",
    },
  });
}
