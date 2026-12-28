import "server-only";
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

/**
 * Every plan found in her likely booking emails. Each email is read in
 * memory by the same reader a pasted confirmation goes through, and then
 * let go: no email, and no part of one beyond the plans, is kept anywhere.
 */
export async function readBookingEmails(
  pass: string,
  around: Around,
): Promise<{ plans: ReadPlan[]; emails: number }> {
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
  const plans = emails.flatMap((email) => {
    for (const text of textsOf(email.payload ?? {})) {
      const reading = readConfirmation(text, around);
      if (reading) return reading.plans;
    }
    return [];
  });
  return { plans, emails: emails.length };
}
