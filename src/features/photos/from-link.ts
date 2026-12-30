import "server-only";
import type { LookupAddress } from "node:dns";
import { lookup } from "node:dns";
import { get } from "node:https";
import { isIP, type LookupFunction } from "node:net";
import { opensAsPicture } from "./bytes";
import { isPublicAddress } from "./public-address";

/**
 * The most a linked picture may weigh before the phone makes it small. The
 * host sends no answer over 4.5 MB.
 */
const MOST_LINKED_BYTES = 4_000_000;
const MOST_HOPS = 3;
const PATIENCE_MS = 8000;

export type LinkedPicture =
  | { ok: true; bytes: Uint8Array<ArrayBuffer> }
  | { ok: false; error: string };

const no = (error: string): LinkedPicture => ({ ok: false, error });
const NOT_A_LINK = no(
  "That link can’t be opened. It should start with https://",
);
const NOT_REACHED = no(
  "That picture can’t be fetched. Save it to your phone, then add it from there.",
);
const TOO_BIG = no(
  "That picture is too big to fetch. Save it to your phone, then add it from there.",
);
const NOT_A_PICTURE = no(
  "That link opens a page, not a picture. Copy the picture itself, or save it to your phone.",
);

type Resolve = (
  host: string,
  done: (error: Error | null, found: LookupAddress[]) => void,
) => void;

const resolve: Resolve = (host, done) => lookup(host, { all: true }, done);

/**
 * Looks a name up and hands over its addresses only when every one of them is
 * public. The connection is made to exactly these addresses, so a name that
 * answers differently the second time has no second time.
 */
export const publicLookup =
  (find: Resolve = resolve): LookupFunction =>
  (host, options, done) =>
    find(host, (error, found) => {
      const [first] = found ?? [];
      if (error || !first) {
        done(error ?? new Error("No address"), "", 0);
      } else if (!found.every(({ address }) => isPublicAddress(address))) {
        done(new Error("Not a public address"), "", 0);
      } else if (options.all) {
        done(null, found);
      } else {
        done(null, first.address, first.family);
      }
    });

/** The address of a link that may be opened, or null. */
export function openable(link: string, from?: URL): URL | null {
  if (!URL.canParse(link, from)) return null;
  const url = new URL(link, from);
  // Picture sites answer on https even where an old link says http.
  if (url.protocol === "http:") url.protocol = "https:";
  if (url.protocol !== "https:") return null;
  if (url.port || url.username || url.password) return null;
  // An address in place of a name is never looked up, so it's checked here.
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && !isPublicAddress(host)) return null;
  return url;
}

type Answer =
  | { moved: string }
  | { status: number }
  | { bytes: Uint8Array<ArrayBuffer> }
  | { tooBig: true };

/** Asks one address once. It follows nothing and reads only so much. */
export type Ask = (url: URL, signal: AbortSignal) => Promise<Answer>;

/** `ask` with the way to look a name up put in, so a test can choose it. */
export const askWith =
  (find?: Resolve, options: { ca?: string; port?: number } = {}): Ask =>
  (url, signal) =>
    new Promise((done, fail) => {
      const request = get(
        url,
        {
          ...options,
          // Its own connection: none is kept open or shared with others.
          agent: false,
          lookup: publicLookup(find),
          signal,
          headers: {
            accept: "image/avif,image/webp,image/png,image/jpeg,image/gif",
            // Unsqueezed, so what is counted is what arrives.
            "accept-encoding": "identity",
            "user-agent": "Mozilla/5.0 (compatible; Tripkit)",
          },
        },
        (response) => {
          const settle = (answer: Answer) => {
            done(answer);
            request.destroy();
          };
          response.on("error", fail);
          const status = response.statusCode ?? 0;
          const { location } = response.headers;
          if (status >= 300 && status < 400 && location) {
            return settle({ moved: location });
          }
          if (status !== 200) return settle({ status });
          if (Number(response.headers["content-length"]) > MOST_LINKED_BYTES) {
            return settle({ tooBig: true });
          }
          const parts: Buffer[] = [];
          let size = 0;
          response.on("data", (part: Buffer) => {
            size += part.length;
            if (size > MOST_LINKED_BYTES) return settle({ tooBig: true });
            parts.push(part);
          });
          response.on("end", () =>
            done({ bytes: new Uint8Array(Buffer.concat(parts)) }),
          );
        },
      );
      request.on("error", fail);
    });

/**
 * Downloads the picture a pasted link points to. The link is a stranger's:
 * it is opened over https only, never at an address inside a private network,
 * for a few seconds and a few megabytes at most, and what comes back counts
 * only when its first bytes are a picture's. Nothing about the trip or the
 * household is sent along.
 */
export async function pictureFrom(
  link: string,
  ask: Ask = askWith(),
): Promise<LinkedPicture> {
  let url = openable(link.trim());
  if (!url) return NOT_A_LINK;
  const signal = AbortSignal.timeout(PATIENCE_MS);
  try {
    for (let hop = 0; hop <= MOST_HOPS; hop++) {
      const answer = await ask(url, signal);
      if ("bytes" in answer) {
        return opensAsPicture(answer.bytes)
          ? { ok: true, bytes: answer.bytes }
          : NOT_A_PICTURE;
      }
      if ("tooBig" in answer) return TOO_BIG;
      if ("status" in answer) return NOT_REACHED;
      const next = openable(answer.moved, url);
      if (!next) return NOT_REACHED;
      url = next;
    }
  } catch {
    // No such site, no answer in time, a private address: all the same to her.
  }
  return NOT_REACHED;
}
