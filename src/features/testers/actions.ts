"use server";

import { z } from "zod";
import { db, unwrap } from "@/lib/db";
import { refresh } from "@/lib/refresh";
import { personHere } from "./recording";

/** Turns it on or off, on every phone of this person. */
export async function setRecording(spaceKey: string, on: boolean) {
  const person = await personHere(spaceKey);
  unwrap(
    await db(spaceKey).rpc("set_recording", {
      person,
      is_on: z.boolean().parse(on),
    }),
  );
  refresh();
}

/** Deletes everything that was kept of this person's way through the app. */
export async function forgetSteps(spaceKey: string) {
  const person = await personHere(spaceKey);
  unwrap(await db(spaceKey).rpc("forget_steps", { person }));
  refresh();
}
