import { z } from "zod";
import { pushKeys } from "@/features/reminders/keys";
import { type Outcome, send } from "@/features/reminders/send";
import { db, unwrap } from "@/lib/db";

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
      path: z.string(),
      due: z.coerce.date(),
      useless_after: z.coerce.date(),
      devices: z
        .array(
          z.object({
            id: z.uuid(),
            endpoint: z.string(),
            p256dh: z.string(),
            auth: z.string(),
          }),
        )
        .nullable(),
    }),
  ),
});

/** The code opens the door here, so this call carries no household's key. */
const NO_HOUSEHOLD = "reminders";

/** What the phones said, as one answer for the reminder. */
function verdict(outcomes: Outcome[]): "sent" | "again" | "failed" {
  // One phone that has it is enough: trying again would ring it twice.
  if (outcomes.includes("sent")) return "sent";
  return outcomes.includes("later") ? "again" : "failed";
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
  const { address, reminders } = claimed.parse(work);

  const settled = { sent: [], again: [], failed: [] } as Record<
    ReturnType<typeof verdict>,
    string[]
  >;
  const gone: string[] = [];
  await Promise.all(
    reminders.map(async (reminder) => {
      const outcomes = await Promise.all(
        (reminder.devices ?? []).map(async (device) => {
          const outcome = await send(
            {
              endpoint: device.endpoint,
              keys: { p256dh: device.p256dh, auth: device.auth },
            },
            {
              title: reminder.title,
              body: reminder.body,
              open: reminder.path,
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
          return outcome;
        }),
      );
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
          outcomes,
        }),
      );
    }),
  );
  unwrap(await client.rpc("settle_reminders", { batch, ...settled, gone }));
  return Response.json({ sent: settled.sent.length });
}
