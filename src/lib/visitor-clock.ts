import "server-only";
import { io } from "next/cache";
import { headers } from "next/headers";
import { cache } from "react";
import { type Stamp, stampIn } from "./clock";

/**
 * The time where the visitor's connection is, by the host's reckoning, so a
 * page can be drawn for their day. Their device has the last word once the
 * page wakes up. Null when the host does not say.
 */
export const visitorNow = cache(async (): Promise<Stamp | null> => {
  const zone = (await headers()).get("x-vercel-ip-timezone");
  // A page fetched ahead of a tap must not keep the hour it was fetched at.
  await io();
  return stampIn(zone);
});
