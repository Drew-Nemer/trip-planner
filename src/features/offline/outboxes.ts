import { keptTaps } from "@/features/leaving/kept-taps";
import { waitingIn } from "./box";

/** Everything but packing ticks that is kept on a phone until it is sent. */
const OUTBOXES = [keptTaps];

/** Sends what waits of one household. Never throws. */
export const sendOutboxes = (spaceKey: string) =>
  Promise.all(OUTBOXES.map((box) => box.send(spaceKey)));

/** The households something still waits for, and where that is stored. */
export const outboxesWaiting = () => OUTBOXES.flatMap((box) => box.waiting());

/** How much still waits of one household, for `useSyncExternalStore`. */
export const countWaiting = (spaceKey: string) =>
  OUTBOXES.reduce((sum, box) => sum + waitingIn(box.of(spaceKey)).length, 0);
export function followOutboxes(notify: () => void) {
  const stops = OUTBOXES.map((box) => box.follow(notify));
  return () => {
    for (const stop of stops) stop();
  };
}
