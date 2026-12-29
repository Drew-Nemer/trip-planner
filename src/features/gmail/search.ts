import "server-only";
import {
  type Booking,
  clock,
  sameBooking,
  wasAt,
} from "@/features/confirmations/again";
import { saysCancelled } from "@/features/confirmations/cancelled";
import type { Around } from "@/features/confirmations/dates";
import { findConfirmation, findPhone } from "@/features/confirmations/details";
import { bookingLink } from "@/features/confirmations/links";
import { markedBookings } from "@/features/confirmations/marked";
import {
  plainText,
  type ReadPlan,
  readConfirmation,
} from "@/features/confirmations/read";

const GMAIL = "https://gmail.googleapis.com/gmail/v1/users/me/messages";

/** The most emails looked at in one check: a year of bookings for most. */
const MOST_EMAILS = 50;

/** Gmail turns away too many questions at once from one person. */
const AT_ONCE = 10;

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
  "wyndhamhotels.com",
  "choicehotels.com",
  "bestwestern.com",
  "delta.com",
  "united.com",
  "aa.com",
  "jetblue.com",
  "southwest.com",
  "alaskaair.com",
  "greyhound.com",
  "flixbus.com",
  "megabus.com",
  "turo.com",
  "hertz.com",
  "avis.com",
  "budget.com",
  "enterprise.com",
  "nationalcar.com",
  "alamo.com",
  "viator.com",
  "getyourguide.com",
  "fareharbor.com",
  "klook.com",
  "epicpass.com",
  "vailresorts.com",
  "ikonpass.com",
  "ticketmaster.com",
  "eventbrite.com",
  "axs.com",
  "seatgeek.com",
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
  "receipt",
  "cancellation",
  "cancelled",
  "canceled",
];

/**
 * The search that picks out likely booking emails, so nothing else in the
 * mailbox is ever opened: what Gmail itself files under reservations, and
 * what a known booking sender sent with a booking word in the subject, from
 * the past year and not advertising. A word in the subject is not enough
 * alone: most mail with "confirmation" in it is about something else.
 */
export function bookingQuery(): string {
  return [
    "newer_than:1y",
    "-category:promotions",
    `{category:reservations (from:(${SENDERS.join(" OR ")}) subject:(${SUBJECT_WORDS.join(" OR ")}))}`,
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
  const subject = header(email, "subject");
  const top = [sender, subject && `Subject: ${subject}`].filter(Boolean);
  const plain = firstBody(email, "text/plain");
  const html = firstBody(email, "text/html");
  return [
    plain && [...top, plain].join("\n"),
    html &&
      `${top.map((line) => `<p>${line.replaceAll("<", "&lt;")}</p>`).join("")}${html}`,
  ].filter((text): text is string => Boolean(text));
}

const sameTime = (a: Booking, b: Booking) =>
  clock(a.start_time) === clock(b.start_time);

const samePlace = (a: Booking, b: Booking) =>
  a.title === b.title && a.day === b.day && sameTime(a, b);

/** A plan found, and its time on the plan now when the email moves it. */
export type Offered = ReadPlan & { was?: string };

/**
 * The plans worth offering out of everything read: on the trip's days, each
 * booking once, in the order they happen. What is on the plan already is left
 * out, unless its time has moved: then it is offered under the name it has
 * there. The newest email is read first, so its time is the one that counts.
 */
export function plansToOffer(
  read: ReadPlan[],
  around: Around,
  onThePlan: Booking[],
): { fresh: Offered[]; already: number } {
  const onTrip = read.filter(
    (plan) =>
      plan.day !== null && plan.day >= around.from && plan.day <= around.to,
  );
  const once = onTrip.filter(
    (plan, at) =>
      onTrip.findIndex(
        (other) => sameBooking(other, plan) || samePlace(other, plan),
      ) === at,
  );
  const fresh = once
    .flatMap((plan): Offered[] => {
      const there = onThePlan.filter((each) => sameBooking(plan, each));
      if (there.length === 0) return [plan];
      const was = there.map((each) => wasAt(each, plan));
      // Two journeys under one number: the one at this time is this one.
      return was.includes(null)
        ? []
        : [{ ...plan, title: there[0].title, was: was[0] ?? undefined }];
    })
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

/** A subject that says a booking is off, not one that names a policy. */
const SAYS_CANCELLED =
  /\bcancell?ed\b|\bcancell?ation (of|confirm\w+|notice|receipt)\b/i;

/** Money back, which is not always the end of the booking. */
const SAYS_REFUND = /\brefund(ed)?\b/i;

type Read = {
  plans: ReadPlan[];
  /** The email says the booking is off. */
  cancelled: boolean;
  /** The numbers of the bookings that are off. */
  numbers: string[];
};

/** The day an email was sent, when its header gives one. */
function sentOn(email: GmailPart): string | undefined {
  const sent = new Date(header(email, "date"));
  return Number.isNaN(sent.getTime())
    ? undefined
    : sent.toISOString().slice(0, 10);
}

/**
 * What one email says. What it states for machines comes first, since none
 * of that is guessed, and the words are read when it states nothing. The
 * link to the booking comes from the formatted copy, since the plain one
 * has lost where its links lead.
 */
function readEmail(email: GmailPart, trip: Around): Read {
  const around = { ...trip, written: sentOn(email) };
  const html = firstBody(email, "text/html");
  const texts = textsOf(email);
  const subject = header(email, "subject");
  const saysOff =
    SAYS_CANCELLED.test(subject) ||
    (SAYS_REFUND.test(subject) && texts.some(saysCancelled));

  const marked = html ? markedBookings(html) : null;
  if (marked) {
    const phone = html && findPhone(plainText(html));
    const link = html && bookingLink(html);
    // Details in the words belong to the booking only when there is one.
    const only = marked.plans.length === 1;
    return {
      plans: marked.plans.map((plan) => ({
        ...plan,
        phone: plan.phone ?? (only ? phone : null),
        url: plan.url ?? (only ? link : null),
      })),
      cancelled: saysOff || marked.plans.length === 0,
      numbers: marked.cancelled,
    };
  }

  // A plain copy can say no more than "see the formatted one".
  const readings = texts.map((text) => readConfirmation(text, around));
  const best =
    readings.find((read) => read?.plans.some((plan) => plan.day !== null)) ??
    null;
  const link = html ? bookingLink(html) : null;
  const number = saysOff
    ? texts.map((text) => findConfirmation(plainText(text))).find(Boolean)
    : null;
  return {
    plans: (best?.plans ?? []).map((plan) => ({
      ...plan,
      url: plan.url ?? link,
    })),
    cancelled: saysOff,
    numbers: number ? [number] : [],
  };
}

/**
 * Everything found in a batch of emails, newest first as Gmail lists them:
 * the plans, and the emails that are plainly a booking (from a booking
 * sender, with a subject that says so) yet gave no plan with a day, so that
 * nothing she is waiting for goes missing without a word. Any other mail is
 * passed over in silence, and so is a cancelled booking, along with the
 * older emails about it.
 */
export function readAll(
  emails: GmailPart[],
  around: Around,
): { plans: ReadPlan[]; unread: Unread[] } {
  const plans: ReadPlan[] = [];
  const unread: Unread[] = [];
  const off: { numbers: Set<string>; plans: ReadPlan[] } = {
    numbers: new Set(),
    plans: [],
  };
  for (const email of emails) {
    const read = readEmail(email, around);
    const dated = read.plans.filter((plan) => plan.day !== null);
    for (const number of read.numbers) off.numbers.add(number);
    if (read.cancelled) {
      off.plans.push(...dated);
      continue;
    }
    plans.push(
      ...dated.filter(
        (plan) =>
          !(plan.confirmation && off.numbers.has(plan.confirmation)) &&
          !off.plans.some((gone) => samePlace(gone, plan)),
      ),
    );
    const sender = senderOf(email);
    const subject = header(email, "subject");
    if (
      dated.length === 0 &&
      isBookingSender(sender.host) &&
      SAYS_BOOKED.test(subject) &&
      !SAYS_REFUND.test(subject)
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
  const messages = found.messages ?? [];
  const emails: { payload?: GmailPart }[] = [];
  for (let at = 0; at < messages.length; at += AT_ONCE) {
    emails.push(
      ...(await Promise.all(
        messages
          .slice(at, at + AT_ONCE)
          .map((message) =>
            ask<{ payload?: GmailPart }>(
              `${GMAIL}/${encodeURIComponent(message.id)}?format=full`,
              pass,
            ),
          ),
      )),
    );
  }
  return {
    ...readAll(
      emails.map((email) => email.payload ?? {}),
      around,
    ),
    emails: emails.length,
  };
}
