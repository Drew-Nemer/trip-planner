"use server";

import { headers } from "next/headers";
import { after } from "next/server";
import { z } from "zod";
import { getMe } from "@/features/spaces/me";
import { stampIn } from "@/lib/clock";
import type { ReminderKind } from "@/lib/database.types";
import { db, unwrap, unwrapRow } from "@/lib/db";
import type { ActionResult } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { pushKeys } from "./keys";
import { REMINDER_KINDS } from "./kinds";
import { type Subscription, subscriptionShape } from "./push-service";
import { refreshAllReminders } from "./refresh";
import { TEST, TEST_WAIT_SECONDS } from "./screens";
import { send } from "./send";

const kindsShape = z.array(z.enum(REMINDER_KINDS));

const zone = z
  .string()
  .max(64)
  .refine((name) => stampIn(name) !== null)
  .nullable()
  .catch(null);

/**
 * Keeps this phone on the household's list, with whose it is, what it wants
 * to hear and the zone it is in now, and brings the reminders up to date for
 * it. Asked when any of that is changed and whenever the app is opened after
 * that, because a phone can be given a new address without saying so.
 */
export async function keepPhone(
  spaceKey: string,
  subscription: Subscription,
  { timeZone, kinds }: { timeZone: string | null; kinds: ReminderKind[] },
): Promise<ActionResult> {
  const { endpoint, keys } = subscriptionShape.parse(subscription);
  const client = db(spaceKey);
  const [space, me] = await Promise.all([
    client.from("spaces").select("id").single().then(unwrapRow),
    getMe(spaceKey),
  ]);
  unwrap(
    await client.from("push_devices").upsert(
      {
        space_id: space.id,
        endpoint,
        ...keys,
        kinds: kindsShape.parse(kinds),
        person_id: me?.id ?? null,
        time_zone: zone.parse(timeZone),
        seen_at: new Date().toISOString(),
        gone_at: null,
      },
      { onConflict: "space_id,endpoint" },
    ),
  );
  after(() => refreshAllReminders(spaceKey));
  return { ok: true };
}

/** Takes this phone off the household's list. Nothing is sent to it again. */
export async function forgetPhone(spaceKey: string, endpoint: string) {
  unwrap(
    await db(spaceKey)
      .from("push_devices")
      .delete()
      .eq("endpoint", z.string().max(1024).parse(endpoint)),
  );
}

/**
 * Sends this phone one test a little later, so there is time to lock it.
 * Returns the test's id, which the phone notes when it arrives.
 */
export async function sendTest(
  spaceKey: string,
  endpoint: string,
): Promise<string> {
  const keys = pushKeys();
  if (!keys) throw new Error("Reminders are not set up");
  const waitMs = TEST_WAIT_SECONDS * 1000;
  const now = Date.now();
  const client = db(spaceKey);
  const phones = unwrap(
    await client
      .from("push_devices")
      .select("*")
      .eq("endpoint", z.string().max(1024).parse(endpoint)),
  );
  const phone = phones[0];
  // One at a time for each phone, however often it is asked for.
  const last = phone?.tested_at ? Date.parse(phone.tested_at) : 0;
  if (!phone || now - last < waitMs) {
    throw new Error("No phone to test, or a test is already on its way");
  }
  unwrap(
    await client
      .from("push_devices")
      .update({ tested_at: new Date(now).toISOString() })
      .eq("id", phone.id),
  );
  const address = z.url().parse((await headers()).get("origin"));
  const test = crypto.randomUUID();
  after(async () => {
    await new Promise((resolve) => setTimeout(resolve, waitMs));
    const outcome = await send(
      {
        endpoint: phone.endpoint,
        keys: { p256dh: phone.p256dh, auth: phone.auth },
      },
      {
        ...TEST,
        open: `${routes.profile(spaceKey)}#reminders`,
        tag: "test",
        test,
      },
      { keys, address, ttlSeconds: 60 },
    );
    console.log(JSON.stringify({ event: "reminder-test", outcome }));
  });
  return test;
}
