import { after } from "next/server";
import { z } from "zod";
import { type Fresh, lookAgain } from "@/features/reminders/fresh";
import { pushKeys } from "@/features/reminders/keys";
import { refreshReminders } from "@/features/reminders/refresh";
import { type Outcome, send } from "@/features/reminders/send";
import { db, unwrap } from "@/lib/db";
import { routes } from "@/lib/routes";

/** The code the database made for this call, and nothing else. */
const asked = z.object({ code: z.uuid() });

const claimed = z.object({
  address: z.url(),
  reminders: z.array(
    z.object({
      id: z.uuid(),
      activity: z.uuid(),
      kind: z.string(),
      title: z.string(),
      body: z.string(),
      /** "/s/<household>/t/<trip>", and then the page in it. */
      path: z.string(),
      due: z.coerce.date(),
      useless_after: z.coerce.date(),
      devices: z
        .array(
          z.object({
            id: z.uuid(),
            /** Whose phone it is, when somebody has said. */
            person: z.uuid().nullish(),
            endpoint: z.string(),
            p256dh: z.string(),
            auth: z.string(),
          }),
        )
        .nullable(),
    }),
  ),
  /** Trips under way whose reminders to write again, every so often. */
  rewrite: z
    .array(z.object({ household: z.string(), trip: z.uuid() }))
    .default([]),
});

/** The code opens the door here, so this call carries no household's key. */
const NO_HOUSEHOLD = "reminders";
const IN_TRIP = /^\/s\/([\w-]+)\/t\/([\w-]+)/;

/** What the phones said, as one answer for the reminder. */
function verdict(outcomes: Outcome[]): "sent" | "again" | "failed" {
  // One phone that has it is enough: trying again would ring it twice.
  if (outcomes.includes("sent")) return "sent";
  return outcomes.includes("later") ? "again" : "failed";
}

type InTrip = { household: string; trip: string };

function tripIn(path: string): InTrip | null {
  const [, household, trip] = IN_TRIP.exec(path) ?? [];
  return trip ? { household, trip } : null;
}

/** Looks once at each trip that something is due for. */
async function lookAtTrips(paths: string[]): Promise<Map<string, Fresh>> {
  const trips = new Map(
    paths.flatMap((path) => {
      const found = tripIn(path);
      return found ? [[found.trip, found]] : [];
    }),
  );
  const looked = await Promise.all(
    [...trips.values()].map(async ({ household, trip }) => {
      const fresh = await lookAgain(household, trip);
      return fresh ? [[trip, fresh] as const] : [];
    }),
  );
  return new Map(looked.flat());
}

/**
 * Sends what is due. The database calls this in the minutes when something
 * is, with a code that works once and for two minutes; the reminders and the
 * phones they go to are only given out against it.
 */
export async function POST(request: Request) {
  const parsed = asked.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return new Response(null, { status: 400 });
  const keys = pushKeys();
  if (!keys) return new Response(null, { status: 503 });

  const client = db(NO_HOUSEHOLD);
  const batch = parsed.data.code;
  const work = unwrap(await client.rpc("claim_reminders", { batch }));
  if (work === null) return new Response(null, { status: 403 });
  const { address, reminders, rewrite } = claimed.parse(work);
  const looked = await lookAtTrips(reminders.map(({ path }) => path));

  const settled = { sent: [], again: [], failed: [] } as Record<
    ReturnType<typeof verdict>,
    string[]
  >;
  const gone: string[] = [];
  await Promise.all(
    reminders.map(async (reminder) => {
      const inTrip = tripIn(reminder.path);
      const fresh = inTrip && looked.get(inTrip.trip);
      const outcomes = await Promise.all(
        (reminder.devices ?? []).map(async (device) => {
          const now = fresh?.(reminder, device.person ?? null);
          // Read again and no longer true for them, such as a plan they
          // aren't going to.
          if (fresh && !now) return [];
          const outcome = await send(
            {
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth },
            },
            {
              title: now?.title ?? reminder.title,
              body: now?.body ?? reminder.body,
              open:
                now && inTrip
                  ? `${routes.space(inTrip.household)}${now.path}`
                  : reminder.path,
              tag: `${reminder.kind}-${reminder.activity}`,
            },
            {
              keys,
              address,
              ttlSeconds:
                (reminder.useless_after.getTime() - Date.now()) / 1000,
            },
          );
          if (outcome === "gone") gone.push(device.id);
          return [outcome];
        }),
      ).then((each) => each.flat());
      const result = verdict(outcomes);
      settled[result].push(reminder.id);
      // Never the words, the page or the phone: only how the timing went.
      console.log(
        JSON.stringify({
          event: "reminder",
          id: reminder.id,
          kind: reminder.kind,
          due: reminder.due.toISOString(),
          at: new Date().toISOString(),
          fresh: Boolean(fresh),
          outcomes,
        }),
      );
    }),
  );
  unwrap(await client.rpc("settle_reminders", { batch, ...settled, gone }));
  // Also the trips just spoken of: what was too early by now has to come later.
  const again = new Map(
    [...rewrite, ...reminders.map(({ path }) => tripIn(path))].flatMap((one) =>
      one ? [[one.trip, one]] : [],
    ),
  );
  after(async () => {
    for (const { household, trip } of again.values()) {
      await refreshReminders(household, trip);
    }
  });
  return Response.json({ sent: settled.sent.length });
}
