import { plainText } from "./read";

/**
 * Tells an email that says a booking is off from the many that only mention
 * cancelling: a policy, a button, a "free cancellation until Friday".
 */

const BOOKING =
  "(?:reservation|booking|stay|trip|table|tickets?|order|flight|train|itinerary|tour)";
const OFF = "cancell?ed";

/** A line that says it and nothing more, as a heading or a status does. */
const ALONE = new RegExp(
  `^(?:(?:your|this) )?(?:${BOOKING} )?(?:status ?:? )?(?:(?:is|was|has been|now) )*${OFF}[.!]?$`,
  "i",
);
const SUBJECT = new RegExp(
  `^subject: (?:(?:re|fwd?): )*(?:${OFF}\\b|cancell?ation (?:of|confirm))`,
  "i",
);
/** "Cancellation number: 88123401": only given once it is done. */
const NUMBER =
  /^cancell?ation (?:number|code|id|confirmation(?: number)?) ?(?::|#|is\b)/i;

const SOON = "(?: now| just| successfully| already)*";
const STATED = [
  `\\b(?:your|this|the) (?:[^.!?]{0,80} )?${BOOKING}\\b[^.!?]{0,80}? (?:is|are|was|were|has been|have been)${SOON} ${OFF}\\b`,
  `\\b(?:we|you)(?:'ve| have)?${SOON} ${OFF} (?:your|this|the)\\b`,
].map((pattern) => new RegExp(pattern, "i"));

/** What turns it into something that might happen, or that did not. */
const DOUBT =
  /\b(?:if|unless|until|once|when|whenever|after|before|should|in case|not|never|only|any)\b|n't\b/i;

export function saysCancelled(raw: string): boolean {
  const lines = plainText(raw)
    .split("\n")
    .map((line) => line.replace(/^[\s|*]+|[\s|*]+$/g, ""));
  return lines.some((line, at) => {
    if (SUBJECT.test(line) || NUMBER.test(line)) return true;
    // A mail app can break a sentence in two; its "if" is on the line above.
    const above = lines[at - 1] ?? "";
    const wrapped = above.length > 40 && !/[.!?:]$/.test(above);
    if (ALONE.test(line) && !(wrapped && DOUBT.test(above))) return true;
    const sentences = (wrapped ? `${above} ${line}` : line).split(
      /(?<=[.!?])\s+/,
    );
    return sentences.some((sentence) =>
      STATED.some((pattern) => {
        const match = pattern.exec(sentence);
        return (
          match !== null &&
          !DOUBT.test(sentence.slice(0, match.index + match[0].length))
        );
      }),
    );
  });
}
