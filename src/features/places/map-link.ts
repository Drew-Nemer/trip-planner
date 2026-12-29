/** Reads the place out of a link copied from Google Maps or Apple Maps. */
import type { Point } from "@/features/travel/distance";

export type LinkedPlace = {
  /** "Hen of the Wood, 55 Community Dr, South Burlington, VT 05403". */
  words: string | null;
  point: Point | null;
};

const GOOGLE =
  /^(?:www\.|maps\.)?google\.(?:com|[a-z]{2}|co\.[a-z]{2}|com\.[a-z]{2})$/;
const APPLE = "maps.apple.com";
/** Hosts whose links only say where the real link is. */
const SHORT = new Set(["maps.app.goo.gl", "goo.gl", "maps.apple"]);

/** The first link in a text that a maps app made, if there is one. */
export function mapLinkIn(text: string): URL | null {
  for (const [found] of text.matchAll(/https?:\/\/[^\s<>"]+/gi)) {
    if (!URL.canParse(found)) continue;
    const url = new URL(found);
    if (isShort(url) || isLong(url)) return url;
  }
  return null;
}

/** True for a link that has to be followed before it says anything. */
export const isShort = ({ hostname, pathname }: URL) =>
  SHORT.has(hostname) &&
  (hostname !== "goo.gl" || pathname.startsWith("/maps/"));

const isLong = ({ hostname, pathname }: URL) =>
  hostname === APPLE ||
  hostname === "maps.google.com" ||
  (GOOGLE.test(hostname) && pathname.startsWith("/maps"));

function pointIn(text: string | null | undefined): Point | null {
  const [, lat, lon] =
    /^\s*(-?\d{1,2}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)\s*$/.exec(
      text ?? "",
    ) ?? [];
  const point = { lat: Number(lat), lon: Number(lon) };
  const isOnEarth = Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180;
  return lat && lon && isOnEarth ? point : null;
}

/** "Hen+of+the+Wood" as it reads. */
function spelled(part: string | undefined): string | null {
  if (!part) return null;
  try {
    return decodeURIComponent(part.replace(/\+/g, " ")).trim() || null;
  } catch {
    return null;
  }
}

/** What a long link says about its place. Null when it says nothing. */
export function readMapLink(url: URL): LinkedPlace | null {
  if (!isLong(url)) return null;
  const { searchParams: asks, pathname, href } = url;
  const first = (...names: string[]) =>
    names.map((name) => asks.get(name)?.trim()).find(Boolean) ?? null;

  let words: string | null;
  let point: Point | null;
  if (url.hostname === APPLE) {
    const name = first("name", "q");
    const address = first("address", "daddr");
    const isNamed = name && !pointIn(name) && !address?.startsWith(name);
    words = isNamed && address ? `${name}, ${address}` : (address ?? name);
    point = pointIn(first("coordinate", "ll", "sll"));
  } else {
    const [, kind, part] =
      /\/maps\/(place|search)\/([^/@]+)/.exec(pathname) ?? [];
    words =
      first("q", "query", "destination", "daddr") ?? spelled(kind && part);
    // The pin itself, and else the middle of the map around it.
    const [, lat, lon] = /!3d(-?[\d.]+)!4d(-?[\d.]+)/.exec(href) ?? [];
    const [, middle] = /\/@(-?[\d.]+,-?[\d.]+)/.exec(pathname) ?? [];
    point = pointIn(`${lat},${lon}`) ?? pointIn(first("ll")) ?? pointIn(middle);
  }
  // A dropped pin has no words, only the point.
  point ??= pointIn(words);
  if (pointIn(words)) words = null;
  return words || point ? { words, point } : null;
}
