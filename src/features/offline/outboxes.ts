import { keptTaps } from "@/features/leaving/kept-taps";
import { keptBags } from "@/features/packing/kept-bags";
import { keptNames } from "@/features/packing/kept-names";
import { waitingIn } from "./box";

/** What says nothing about anybody, so it can wait here after signing out. */
const NAMELESS = [keptTaps, keptBags];
/** Everything but packing ticks that is kept on a phone until it is sent. */
const OUTBOXES = [...NAMELESS, keptNames];

/** Sends what waits of one household. Never throws. */
export const sendOutboxes = (spaceKey: string) =>
  Promise.all(OUTBOXES.map((box) => box.send(spaceKey)));

/** The households something still waits for. */
export const outboxesWaiting = () => OUTBOXES.flatMap((box) => box.waiting());

/** Where the part of it is stored that stays after signing out. */
export const staysWaiting = () =>
  NAMELESS.flatMap((box) => box.waiting()).map(({ storedAt }) => storedAt);

/**
 * How much still waits of one household, for `useSyncExternalStore`. A thing
 * counts once, whether its bag, its name or both wait, and not at all when
 * its tick was `counted` already.
 */
export const countWaiting = (spaceKey: string, counted: ReadonlySet<string>) =>
  new Set(
    OUTBOXES.flatMap((box) => waitingIn<unknown>(box.of(spaceKey)))
      .map(([key]) => key)
      .filter((key) => !counted.has(key)),
  ).size;

export function followOutboxes(notify: () => void) {
  const stops = OUTBOXES.map((box) => box.follow(notify));
  return () => {
    for (const stop of stops) stop();
  };
}
