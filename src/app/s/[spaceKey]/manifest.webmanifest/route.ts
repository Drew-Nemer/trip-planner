import type { MetadataRoute } from "next";
import { APP_NAME, APP_TAGLINE } from "@/lib/app";
import { routes } from "@/lib/routes";

/**
 * What a phone reads when the app is added to the home screen. There is one
 * per household, because the icon has to open that household's own trips: an
 * iPhone gives a home screen app its own storage, so it can't remember which
 * link was open in Safari.
 */
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ spaceKey: string }> },
) {
  const { spaceKey } = await params;
  const home = routes.space(encodeURIComponent(spaceKey));
  const manifest: MetadataRoute.Manifest = {
    id: home,
    name: APP_NAME,
    short_name: APP_NAME,
    description: APP_TAGLINE,
    start_url: home,
    // The whole site, so signing in with Google comes back into the app.
    scope: "/",
    display: "standalone",
    background_color: "#f4f5f6",
    theme_color: "#f4f5f6",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
  return new Response(JSON.stringify(manifest), {
    headers: {
      "Content-Type": "application/manifest+json",
      // The address holds the household's link, so no shared cache keeps it.
      "Cache-Control": "private, max-age=3600",
    },
  });
}
