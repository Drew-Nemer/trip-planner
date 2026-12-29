import { lastPiece } from "@/components/quick-add";
import { withCommas } from "./quick-add";

/** `lastPiece` for a line of things to pack or wear, parted at "and" too. */
export const lastThing = (line: string) => lastPiece(withCommas(line, true));
