import { keptTaps } from "@/features/leaving/kept-taps";
import { keptBags } from "@/features/packing/kept-bags";
import { waitingIn } from "./box";

/** Everything but packing ticks that is kept on a phone until it is sent. */
const OUTBOXES = [keptTaps, keptBags];

/** Sends what waits of one household. Never throws. */
export const sendOutboxes = (spaceKey: string) =>
  Promise.all(OUTBOXES.map((box) => box.send(spaceKey)));

/** The households something still waits for, and where that is stored. */
export const outboxesWaiting = () => OUTBOXES.flatMap((box) => box.waiting());

/**
 * How much still waits of one household, for `useSyncExternalStore`. A thing
 * whose tick was `counted` already is not counted once more for its bag.
 */
export const countWaiting = (spaceKey: string, counted: ReadonlySet<string>) =>
  OUTBOXES.flatMap((box) => waitingIn<unknown>(box.of(spaceKey))).filter(
    ([key]) => !counted.has(key),
  ).length;
export function followOutboxes(notify: () => void) {
  const stops = OUTBOXES.map((box) => box.follow(notify));
  return () => {
    for (const stop of stops) stop();
  };
}
