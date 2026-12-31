/** All that is turned into plain words before either reader reads it. */
import { asAllPacked } from "./done-packing";
import { withNotPacked } from "./not-packed";
import { type IsOn, withSwaps } from "./swapped";
import { STARTS, type Turn, type Turned } from "./turned";
import { asDressed } from "./worn-words";

/** "Get dressed for the show, a wig and boots and take photos". */
const DRESSED_THEN = new RegExp(
  `${STARTS}((?:(?:get(?:ting)?|be(?:ing)?) )?(?:all )?dressed(?: up)? for [^.;!?\\n]+?)(?:\\s*,\\s*(?:and\\s+)?|\\s+and\\s+)(?:then\\s+)?(?=(?:take|get|go|have|do|head|meet|drive|leave|grab|eat|watch|see|stop|walk|pick|call|buy|hang out|relax)\\b)`,
  "gi",
);

/** What is worn is one thing, and what is done after it another. */
function withDressed(text: string): Turned {
  const turns: Turn[] = [];
  const plain = text.replace(
    DRESSED_THEN,
    (all: string, before: string, _asks: string, first: string) => {
      const to = asDressed(first);
      if (to === first) return all;
      turns.push({ from: first, to });
      return `${before}${to}. `;
    },
  );
  return { plain, turns };
}

export function inPlainWords(spoken: string, isOn?: IsOn): Turned {
  // "Finish packing but leave the kite out" is heard as a whole.
  const packed = withNotPacked(asAllPacked(spoken));
  const swapped = withSwaps(packed.plain, isOn);
  const { plain, turns } = withDressed(swapped.plain);
  return { plain, turns: [...packed.turns, ...swapped.turns, ...turns] };
}
