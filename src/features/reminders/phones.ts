import "server-only";
import type { PushDevice } from "@/lib/database.types";
import { db, unwrap } from "@/lib/db";

type Phone = Pick<PushDevice, "person_id" | "time_zone">;

/** The household's phones that want reminders, the last one opened first. */
export async function listPhones(spaceKey: string): Promise<Phone[]> {
  return unwrap(
    await db(spaceKey)
      .from("push_devices")
      .select("person_id, time_zone")
      .is("gone_at", null)
      .order("seen_at", { ascending: false }),
  );
}

/** The zone to read a day by when the place it is spent in is unknown. */
export const zoneOnPhone = (phones: Phone[]): string | null =>
  phones.find(({ time_zone }) => time_zone)?.time_zone ?? null;
