import { outbox } from "@/features/offline/outbox";
import { isTap } from "./taps";

/** The taps made at checkout on this phone, sent on when there is signal. */
export const keptTaps = outbox({
  name: "leaving",
  path: "leaving",
  isValue: isTap,
});
