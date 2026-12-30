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
} from "./google";
import { wayBack } from "./way-back";

/**
 * Starts a check of her Gmail for bookings on this trip: remembers which
 * trip it is for, then hands her to Google to say yes or no. The trip's
 * address never goes to Google; it waits in a cookie only this app's
 * return page can read.
 */
export async function checkGmail(
  spaceKey: string,
  tripId: string,
  /** The plan whose booking is looked for, if it is about one. */
  planId?: string,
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
    planId && id.parse(planId),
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
 * from one plan, it opens again, with its booking on it.
 */
export async function addGmailFinds(
  spaceKey: string,
  tripId: string,
  /** The plan the booking was looked for from, if it was. */
  lookedFrom: string | undefined,
  plans: unknown,
) {
  await addReadPlans(spaceKey, tripId, plans, lookedFrom ?? null);
  (await cookies()).delete({ name: GMAIL_CHECK, path: GMAIL_PATH });
  redirect(await wayBack({ spaceKey, tripId, planId: lookedFrom }));
}
