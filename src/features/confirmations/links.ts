/**
 * Finds the link to a booking in a confirmation email: the one that opens
 * the reservation itself. It needs the email's HTML, because a plain-text
 * copy has lost where its links lead.
 *
 * A link is taken only when its own words say what it is. No link is better
 * than a wrong one, so nothing is guessed, and a link that only cancels is
 * never taken: it should not be one tap away on a plan.
 */

import { attribute, decoded, safeAddress } from "./html";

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

/** "Modify" beside "Cancel", with nothing more: it opens the booking too. */
const CHANGES_IT = /^(?:manage|modify|change|edit|view details)$/i;

const ONLY_CANCELS = /\bcancel/i;
const ALSO_OPENS = /\b(view|see|manage|modify|change|edit)\b/i;

/** About the email or the sender's mailings, not about the booking. */
const ABOUT_THE_EMAIL = /\b(e-?mail|preferences|subscri\w*|browser)\b/i;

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

/**
 * The address of the link that opens the booking, or null when the email
 * has no link that plainly says so.
 */
export function bookingLink(html: string): string | null {
  let changesIt: string | null = null;
  let getsYouIn: string | null = null;
  for (const [, tag, inside] of html.matchAll(
    /<a\b([^>]*)>([\s\S]*?)<\/a\s*>/gi,
  )) {
    const address = safeAddress(attribute(tag, "href"), LONGEST);
    if (!address) continue;
    const words = wordsOf(inside);
    if (words.length > MOST_WORDS || ABOUT_THE_EMAIL.test(words)) continue;
    if (ONLY_CANCELS.test(words) && !ALSO_OPENS.test(words)) continue;
    if (OPENS_THE_BOOKING.test(words)) return address;
    if (!changesIt && CHANGES_IT.test(words)) changesIt = address;
    if (!getsYouIn && GETS_YOU_IN.test(words)) getsYouIn = address;
  }
  return changesIt ?? getsYouIn;
}
