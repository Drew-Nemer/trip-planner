"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { addReadPlans } from "@/features/confirmations/actions";
import { getTrip } from "@/features/trips/queries";
import { id } from "@/lib/forms";
import {
  beginCheck,
  consentAddress,
  GMAIL_CHECK,
  GMAIL_PATH,
  gmailClient,
  type LookedFrom,
} from "./google";
import { wayBack } from "./way-back";

/** Only what a check can really be asked for from. */
const lookedFrom = ({ planId, page }: LookedFrom): LookedFrom => ({
  planId: planId && id.parse(planId),
  page: page === "bookings" ? page : undefined,
});

/**
 * Starts a check of her Gmail for bookings on this trip: remembers which
 * trip it is for, then hands her to Google to say yes or no. The trip's
 * address never goes to Google; it waits in a cookie only this app's
 * return page can read.
 */
export async function checkGmail(
  spaceKey: string,
  tripId: string,
  from: LookedFrom = {},
) {
  const client = gmailClient();
  if (!client) throw new Error("Reading Gmail is not set up");
  // The key must open the trip before anything is begun for it.
  const trip = await getTrip(spaceKey, tripId);

  const sent = await headers();
  const origin =
    sent.get("origin") ??
    `${sent.get("x-forwarded-proto") ?? "https"}://${sent.get("host")}`;
  const check = beginCheck(
    spaceKey,
    trip.id,
    origin + GMAIL_PATH,
    lookedFrom(from),
  );
  (await cookies()).set(GMAIL_CHECK, JSON.stringify(check), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: GMAIL_PATH,
    maxAge: 10 * 60,
  });
  redirect(consentAddress(client.id, check));
}

/**
 * Adds the plans she kept from what was found, then shows her the plan. Coming
 * from one plan, it opens again, with its booking on it; from Bookings, the
 * new tickets lie there.
 */
export async function addGmailFinds(
  spaceKey: string,
  tripId: string,
  from: LookedFrom,
  plans: unknown,
) {
  const back = lookedFrom(from);
  await addReadPlans(spaceKey, tripId, plans, back.planId ?? null);
  (await cookies()).delete({ name: GMAIL_CHECK, path: GMAIL_PATH });
  redirect(await wayBack({ spaceKey, tripId, ...back }));
}
