import { photoKind } from "@/features/photos/kinds";
import { readPhoto } from "@/features/photos/store";
import { id } from "@/lib/forms";

/**
 * A plan's photo, or the picture of its ticket. The household's key in the address is checked by the
 * database like any other read, so another household's link finds nothing.
 * Only the browser that asked may keep it, never a cache in between.
 */
export async function GET(
  _request: Request,
  {
    params,
  }: { params: Promise<{ spaceKey: string; planId: string; kind: string }> },
) {
  const { spaceKey, planId, kind } = await params;
  const asked = photoKind.safeParse(kind);
  const photo =
    asked.success && id.safeParse(planId).success
      ? await readPhoto(spaceKey, planId, asked.data)
      : null;
  if (!photo) {
    return new Response("No photo here", {
      status: 404,
      headers: { "Cache-Control": "no-store" },
    });
  }
  return new Response(photo.bytes, {
    headers: {
      "Content-Type": photo.type,
      // The address changes when the photo does.
      "Cache-Control": "private, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; sandbox",
      "Cross-Origin-Resource-Policy": "same-origin",
    },
  });
}
