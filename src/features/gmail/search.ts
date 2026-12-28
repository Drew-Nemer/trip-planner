import "server-only";
import { bookingLink } from "@/features/confirmations/links";
import {
  type Around,
  type ReadPlan,
  readConfirmation,
} from "@/features/confirmations/read";

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

/** The most emails looked at in one check. */
const MOST_EMAILS = 25;

/** Who booking confirmations usually come from. */
const SENDERS = [
  "amtrak.com",
  "opentable.com",
  "resy.com",
  "exploretock.com",
  "sevenrooms.com",
  "booking.com",
  "airbnb.com",
  "vrbo.com",
  "expedia.com",
  "hotels.com",
  "marriott.com",
  "hilton.com",
  "hyatt.com",
  "ihg.com",
  "delta.com",
  "united.com",
  "aa.com",
  "jetblue.com",
  "southwest.com",
  "alaskaair.com",
];

/** What their subject lines usually say. */
const SUBJECT_WORDS = [
  "confirmation",
  "confirmed",
  "reservation",
  "itinerary",
  "eticket",
  "e-ticket",
  "booking",
  "ticket",
];

/**
 * The search that picks out likely booking emails, so nothing else in the
 * mailbox is ever opened: from a known booking sender or with a booking
 * word in the subject, from the past year, and not advertising.
 */
export function bookingQuery(): string {
  return [
    "newer_than:1y",
    "-category:promotions",
    `{from:(${SENDERS.join(" OR ")}) subject:(${SUBJECT_WORDS.join(" OR ")})}`,
  ].join(" ");
}

/** The parts of Gmail's answer for one email that are used here. */
export type GmailPart = {
  mimeType?: string;
  headers?: { name: string; value: string }[];
  body?: { data?: string };
  parts?: GmailPart[];
};

const header = (part: GmailPart, name: string) =>
  part.headers?.find((held) => held.name.toLowerCase() === name)?.value ?? "";

function firstBody(part: GmailPart, mimeType: string): string | null {
  if (part.mimeType === mimeType && part.body?.data) {
    const bytes = Buffer.from(part.body.data, "base64url");
    const charset = /charset="?([\w-]+)/i.exec(header(part, "content-type"));
    try {
      return new TextDecoder(charset?.[1] ?? "utf-8").decode(bytes);
    } catch {
      return bytes.toString("utf8");
    }
  }
  for (const inner of part.parts ?? []) {
    const found = firstBody(inner, mimeType);
    if (found) return found;
  }
  return null;
}

/**
 * An email as the texts worth reading, best first: its plain body, which
 * keeps each label and address on a line of its own, then its formatted
 * one. Each starts with who sent it and the subject line, as a pasted
 * email would, because that is how the reader tells an Amtrak ticket from
 * a table at a restaurant.
 */
export function textsOf(email: GmailPart): string[] {
  const sender = header(email, "from")
    .replace(/<[^>]*>/g, "")
    .trim();
  const top = [sender, header(email, "subject")].filter(Boolean);
  const plain = firstBody(email, "text/plain");
  const html = firstBody(email, "text/html");
  return [
    plain && [...top, plain].join("\n"),
    html &&
      `${top.map((line) => `<p>${line.replaceAll("<", "&lt;")}</p>`).join("")}${html}`,
  ].filter((text): text is string => Boolean(text));
}

const sameBooking = (
  a: ReadPlan,
  b: Pick<ReadPlan, "confirmation" | "day" | "category">,
) =>
  a.confirmation !== null &&
  a.confirmation === b.confirmation &&
  a.day === b.day &&
  a.category === b.category;

/**
 * The plans worth offering out of everything read: on the trip's days, not
 * on the plan already, each booking once, in the order they happen.
 */
export function plansToOffer(
  read: ReadPlan[],
  around: Around,
  onThePlan: Pick<ReadPlan, "confirmation" | "day" | "category">[],
): { fresh: ReadPlan[]; already: number } {
  const onTrip = read.filter(
    (plan) =>
      plan.day !== null && plan.day >= around.from && plan.day <= around.to,
  );
  const once = onTrip.filter(
    (plan, at) =>
      onTrip.findIndex(
        (other) =>
          sameBooking(other, plan) ||
          (other.title === plan.title &&
            other.day === plan.day &&
            other.start_time === plan.start_time),
      ) === at,
  );
  const fresh = once
    .filter((plan) => !onThePlan.some((there) => sameBooking(plan, there)))
    .sort((a, b) =>
      `${a.day} ${a.start_time ?? ""}`.localeCompare(
        `${b.day} ${b.start_time ?? ""}`,
      ),
    );
  return { fresh, already: once.length - fresh.length };
}

async function ask<Answer>(address: string, pass: string): Promise<Answer> {
  const response = await fetch(address, {
    headers: { authorization: `Bearer ${pass}` },
    cache: "no-store",
  });
  if (!response.ok) throw new Error(`Gmail answered ${response.status}`);
  return response.json();
}

/** An email that looked like a booking and could not be read. */
export type Unread = { sender: string; subject: string };

/** "OpenTable <no-reply@opentable.com>" as its name and where it is from. */
function senderOf(email: GmailPart): { name: string; host: string } {
  const from = header(email, "from");
  const address = /<([^>]*)>/.exec(from)?.[1] ?? from;
  const host = address.split("@").pop()?.trim().toLowerCase() ?? "";
  const name = from.replace(/<[^>]*>/g, "").replace(/^["\s]+|["\s]+$/g, "");
  return { name: name || host, host };
}

const isBookingSender = (host: string) =>
  SENDERS.some((known) => host === known || host.endsWith(`.${known}`));

/**
 * A subject that says a booking was made, which is narrower than the words
 * the search uses: "Booking ideas for your winter" is not one.
 */
const SAYS_BOOKED =
  /\b(confirm(ed|ation)|reservation|itinerary|e-?tickets?|receipt|your (booking|tickets?|trip|stay|order))\b/i;

/**
 * The plans in one email. The link to the booking comes from the formatted
 * copy of the email, since the plain copy that reads best has lost where
 * its links lead.
 */
function plansIn(email: GmailPart, around: Around): ReadPlan[] {
  for (const text of textsOf(email)) {
    const reading = readConfirmation(text, around);
    if (!reading) continue;
    const html = firstBody(email, "text/html");
    const link = html ? bookingLink(html) : null;
    return reading.plans.map((plan) => ({ ...plan, url: plan.url ?? link }));
  }
  return [];
}

/**
 * Everything found in a batch of emails: the plans, and the emails that
 * are plainly a booking (from a booking sender, with a subject that says
 * so) yet gave no plan with a day, so that nothing she is waiting for goes
 * missing without a word. Any other mail is passed over in silence.
 */
export function readAll(
  emails: GmailPart[],
  around: Around,
): { plans: ReadPlan[]; unread: Unread[] } {
  const plans: ReadPlan[] = [];
  const unread: Unread[] = [];
  for (const email of emails) {
    const found = plansIn(email, around).filter((plan) => plan.day !== null);
    plans.push(...found);
    const sender = senderOf(email);
    const subject = header(email, "subject");
    if (
      found.length === 0 &&
      isBookingSender(sender.host) &&
      SAYS_BOOKED.test(subject)
    ) {
      unread.push({ sender: sender.name, subject });
    }
  }
  return { plans, unread };
}

/**
 * Every plan found in her likely booking emails. Each email is read in
 * memory by the same reader a pasted confirmation goes through, and then
 * let go: no email, and no part of one beyond the plans, is kept anywhere.
 */
export async function readBookingEmails(
  pass: string,
  around: Around,
): Promise<{ plans: ReadPlan[]; unread: Unread[]; emails: number }> {
  const found = await ask<{ messages?: { id: string }[] }>(
    `${GMAIL}?${new URLSearchParams({
      q: bookingQuery(),
      maxResults: String(MOST_EMAILS),
    })}`,
    pass,
  );
  const emails = await Promise.all(
    (found.messages ?? []).map((message) =>
      ask<{ payload?: GmailPart }>(
        `${GMAIL}/${encodeURIComponent(message.id)}?format=full`,
        pass,
      ),
    ),
  );
  return {
    ...readAll(
      emails.map((email) => email.payload ?? {}),
      around,
    ),
    emails: emails.length,
  };
}
