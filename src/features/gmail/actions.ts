"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { addReadPlans } from "@/features/confirmations/actions";
import { getTrip } from "@/features/trips/queries";
import { routes } from "@/lib/routes";
import {
  beginCheck,
  consentAddress,
  GMAIL_CHECK,
  GMAIL_PATH,
  gmailClient,
} from "./google";

/**
 * Starts a check of her Gmail for bookings on this trip: remembers which
 * trip it is for, then hands her to Google to say yes or no. The trip's
 * address never goes to Google; it waits in a cookie only this app's
 * return page can read.
 */
export async function checkGmail(spaceKey: string, tripId: string) {
  const client = gmailClient();
  if (!client) throw new Error("Reading Gmail is not set up");
  // The key must open the trip before anything is begun for it.
  const trip = await getTrip(spaceKey, tripId);

  const sent = await headers();
  const origin =
    sent.get("origin") ??
    `${sent.get("x-forwarded-proto") ?? "https"}://${sent.get("host")}`;
  const check = beginCheck(spaceKey, trip.id, origin + GMAIL_PATH);
  (await cookies()).set(GMAIL_CHECK, JSON.stringify(check), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: GMAIL_PATH,
    maxAge: 10 * 60,
  });
  redirect(consentAddress(client.id, check));
}

/** Adds the plans she kept from what was found, then shows her the plan. */
export async function addGmailFinds(
  spaceKey: string,
  tripId: string,
  plans: unknown,
) {
  await addReadPlans(spaceKey, tripId, plans);
  (await cookies()).delete({ name: GMAIL_CHECK, path: GMAIL_PATH });
  redirect(routes.trip(spaceKey, tripId));
}
