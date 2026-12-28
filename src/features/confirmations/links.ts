/**
 * Finds the link to a booking in a confirmation email: the one that opens
 * the reservation itself. It needs the email's HTML, because a plain-text
 * copy has lost where its links lead.
 *
 * A link is taken only when its own words say what it is. No link is better
 * than a wrong one, so nothing is guessed, and a link that only cancels is
 * never taken: it should not be one tap away on a plan.
 */

/** The longest address a plan can hold. */
const LONGEST = 500;

/** A button or a short line says what it is in a few words. */
const MOST_WORDS = 80;

/** "View reservation", "Manage my trip", "Booking details", "Modify or cancel". */
const OPENS_THE_BOOKING =
  /\b(view|see|manage|modify|change|edit|update|review)\b.*\b(reservation|booking|trip|itinerary|stay|order)\b|\b(reservation|booking|trip|itinerary) details\b|\b(modify|change|manage)\b.*\bcancel\b/i;

/** "Check in", "Get your tickets", "View boarding pass". */
const GETS_YOU_IN =
  /\b(online )?check[\s-]?in\b|\b(get|view|see|show|print|download)\b.*\b(e-?tickets?|tickets?|boarding pass(es)?|voucher)\b/i;

const ONLY_CANCELS = /\bcancel/i;
const ALSO_OPENS = /\b(view|see|manage|modify|change|edit)\b/i;

/** About the email or the sender's mailings, not about the booking. */
const ABOUT_THE_EMAIL = /\b(e-?mail|preferences|subscri\w*|browser)\b/i;

const NAMED: Record<string, string> = {
  amp: "&",
  quot: '"',
  apos: "'",
  lt: "<",
  gt: ">",
  nbsp: " ",
};

/** Text as a browser would show it: `&amp;` as `&`, `&#38;` as `&`. */
function decoded(text: string): string {
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
    const lower = String(name).toLowerCase();
    if (lower.startsWith("#")) {
      const code = lower.startsWith("#x")
        ? Number.parseInt(lower.slice(2), 16)
        : Number.parseInt(lower.slice(1), 10);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
    }
    return NAMED[lower] ?? whole;
  });
}

const attribute = (tag: string, name: string) => {
  const found = new RegExp(
    `\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`,
    "i",
  ).exec(tag);
  return found ? decoded(found[1] ?? found[2] ?? found[3] ?? "").trim() : "";
};

/** What a link says: its text, or the words of the picture it is made of. */
function wordsOf(inside: string): string {
  return decoded(
    inside
      .replace(/<img\b[^>]*>/gi, (picture) => ` ${attribute(picture, "alt")} `)
      .replace(/<[^>]*>/g, " "),
  )
    .replace(/\s+/g, " ")
    .trim();
}

/** A full https address, short enough to keep, or null. */
function safeAddress(address: string): string | null {
  if (address.length > LONGEST || /\s/.test(address)) return null;
  try {
    const parsed = new URL(address);
    return parsed.protocol === "https:" && parsed.hostname ? address : null;
  } catch {
    return null;
  }
}

/**
 * The address of the link that opens the booking, or null when the email
 * has no link that plainly says so.
 */
export function bookingLink(html: string): string | null {
  let getsYouIn: string | null = null;
  for (const [, tag, inside] of html.matchAll(
    /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi,
  )) {
    const address = safeAddress(attribute(tag, "href"));
    if (!address) continue;
    const words = wordsOf(inside);
    if (words.length > MOST_WORDS || ABOUT_THE_EMAIL.test(words)) continue;
    if (ONLY_CANCELS.test(words) && !ALSO_OPENS.test(words)) continue;
    if (OPENS_THE_BOOKING.test(words)) return address;
    if (!getsYouIn && GETS_YOU_IN.test(words)) getsYouIn = address;
  }
  return getsYouIn;
}
