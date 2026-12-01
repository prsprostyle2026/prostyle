import { getSignedInUser } from "@/lib/auth";
import { query } from "@/lib/db";
import { isUuid } from "@/lib/documents";
import { PUBLIC_UPLOAD_KINDS, type UploadKind } from "@/lib/uploads";

// GET /files/<id>: an uploaded file. Tournament banners and UPI QR codes are public;
// Aadhaar cards and player photos are only sent to signed-in staff.
export async function GET(_req: Request, ctx: RouteContext<"/files/[id]">) {
  const { id } = await ctx.params;
  if (!isUuid(id)) return new Response("Not found", { status: 404 });
  const { rows } = await query<{ kind: UploadKind; content_type: string; data: Buffer }>(
    "SELECT kind, content_type, data FROM uploads WHERE id = $1",
    [id],
  );
  const file = rows[0];
  if (!file) return new Response("Not found", { status: 404 });

  const isPublic = PUBLIC_UPLOAD_KINDS.includes(file.kind);
  // Same answer for "doesn't exist" and "not allowed", so private file ids can't be probed.
  if (!isPublic && !(await getSignedInUser())) return new Response("Not found", { status: 404 });

  return new Response(new Uint8Array(file.data), {
    headers: {
      "Content-Type": file.content_type,
      "Content-Length": String(file.data.length),
      "X-Content-Type-Options": "nosniff",
      "Content-Disposition": "inline",
      // Files never change (a new upload gets a new id), so public ones can be cached for good.
      "Cache-Control": isPublic ? "public, max-age=31536000, immutable" : "private, no-store",
    },
  });
}
