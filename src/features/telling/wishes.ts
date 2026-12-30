/**
 * Hears the plain ask behind polite, unsure or reported words. "Could we maybe
 * push dinner to 8?" and "we moved dinner to 8" both say "push dinner to 8",
 * and "ten, wait no, make that eleven" says eleven.
 */

/** What is done to a plan that is there already. */
const MOVES =
  "move|push|change|switch|shift|bump|reschedule|slide|skip|drop|remove";
const US = "(?:we|i)";
const SOFT =
  "(?:(?:maybe|perhaps|possibly|probably|just|also|please|now|already|actually|all|really|still)\\s+)*";

/** Asks whether something could be, and so wishes for it. */
const ASKED = [
  `(?:can|could|shall|should|may|might) ${US}`,
  `(?:is it|would it be) (?:possible|ok|okay|all right|alright|fine) (?:to|if ${US}(?: can| could)?)`,
  `(?:is there )?any (?:chance|way) (?:to|${US}(?: can| could)?)`,
  `(?:what if|how about)(?: ${US}(?: can| could)?)?`,
  `do you think ${US} (?:can|could|should)`,
].join("|");
/** Says that it may be, should be or will be. */
const SAID = [
  "let's",
  `${US}(?:'ll|'d| will| would| should| could| can| may| might)(?: better| rather)?`,
].join("|");
const NEEDED = `(?:${US}(?:'d| would| may| might|'ll| will|'re| are|'m| am)?\\s+)?${SOFT}(?:(?:want|need|have|got|going|like|love|prefer|hoping|planning) to|gonna|wanna|gotta)`;

const starts = (words: string, before: string) =>
  new RegExp(`^${SOFT}(?:${words})\\s+${SOFT}(?=(?:${before})\\b)`, "i");

const WISH = starts(ASKED, `${MOVES}|cancel|make|do|have`);
const SAYING = starts(SAID, `${MOVES}|cancel|make|do|have`);
/** "I need to cancel the spa" may be a call to make, so it stays as it is. */
const NEEDING = starts(NEEDED, MOVES);
/** "Maybe push the spa to 8", with nobody named. */
const UNSURE = new RegExp(
  `^(?:maybe|perhaps|possibly)\\s+(?=(?:${MOVES})\\b)`,
  "i",
);

const BASES: Record<string, string> = {
  mov: "move",
  chang: "change",
  reschedul: "reschedule",
  slid: "slide",
  skipp: "skip",
  dropp: "drop",
  remov: "remove",
  cancell: "cancel",
};
const DOING =
  "(mov|push|chang|switch|shift|bump|reschedul|slid|skipp|dropp|remov|cancell?)(?:ed|ing)";
/** "We're moving dinner to 8", "I moved dinner to 8", "how about moving it". */
const REPORTED = new RegExp(
  `^${SOFT}(?:${US}(?:'ve|'re|'m|'d| have| had| are| am)?|${ASKED})\\s+${SOFT}${DOING}\\s+(?!off\\b)`,
  "i",
);

/** The same ask without the words around it. Anything else stays as it is. */
export function plainAsk(words: string): string {
  const reported = words.replace(
    REPORTED,
    (_, verb: string) => `${BASES[verb.toLowerCase()] ?? verb.toLowerCase()} `,
  );
  if (reported !== words) return reported;
  for (const way of [WISH, NEEDING, SAYING, UNSURE]) {
    if (way.test(words)) return words.replace(way, "");
  }
  return words;
}

const DOES =
  "add|put|pack|unpack|move|push|change|switch|swap|make|set|mark|remind|remove|delete|cancel|schedule|note|write|save|list|stick|throw|toss|place|take(?= [^.!?\\n]*\\b(?:off|out)\\b)|bring(?= [^.!?\\n]*\\b(?:forward|up)\\b)";
const CAN_YOU = new RegExp(
  `((?:^|[,;])\\s*(?:(?:hey|hi|okay|ok|so|oh|and|but|also|then|now|please)\\b[\\s,]*)*|\\s(?:and|then|also)\\s+)(?:can|could|would|will) you (?:please )?${SOFT}(?=(?:${DOES})\\b)`,
  "gi",
);
const ONE_SENTENCE = /(?:[^.!?\n]|\.(?=\d))+[.!?\n]*/g;
const STILL_ASKS =
  /\b(?:what|when|where|which|who|how|why|do|does|did|is|are)\b/i;

/**
 * "Can you add a scarf to the tote?" without the asking, or a model takes it
 * for a question. "Can we", "will it" and "can you tell me" stay.
 */
export const withoutCanYou = (text: string) =>
  text.replace(ONE_SENTENCE, (one) => {
    const plain = one.replace(CAN_YOU, "$1");
    if (plain === one || STILL_ASKS.test(plain)) return plain;
    return plain.replace(/\?+(?=\s*$)/, ".");
  });

/** "Can we move the spa?" wants it moved, and "can we ski there?" wants to know. */
export const isWish = (words: string) =>
  WISH.test(words) || (REPORTED.test(words) && !/^(?:we|i)\b/i.test(words));

/** "Can we go skating Sunday?" is a plan, once it says when. */
export const isWishedPlan = (words: string) =>
  /^(?:can|could|shall|should) (?:we|i) (?:(?:maybe|also|just|please) )*(?:go|have|do|get|grab|visit|see|eat|try|add)\b/i.test(
    words,
  );

const OOPS =
  "(?:no|nope|wait|sorry|oops|actually|i mean|scratch that|hold on|hang on)";
const TIME =
  "(?:(?:at|to|on) )?(?:\\d{1,2}(?::\\d\\d)?|noon|midnight|(?:mon|tues|wednes|thurs|fri|satur|sun)day|tomorrow|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve)\\b";
const FIXES = "(?:make|change|move|push) (?:it|that)\\b";

/** Where words that take something back start, for a voice without commas. */
export const TAKES_BACK = `\\s+(?=(?:${OOPS}\\b[\\s,]*)+${FIXES}|(?:${OOPS}\\b[\\s,]*){2,}${TIME})`;

/** Only that something was wrong. What is right comes after it. */
const ONLY_OOPS = new RegExp(`^(?:${OOPS}\\b[\\s,]*)+$`, "i");
export const isOops = (part: string) => ONLY_OOPS.test(part.trim());

const OOPS_THEN = new RegExp(
  `^(?:${OOPS}\\b[\\s,]*)+(?=${FIXES}|${TIME})`,
  "i",
);
/** "No, make that 11" without the "no". Null when nothing is taken back. */
export function afterOops(part: string): string | null {
  const rest = part.trim().replace(OOPS_THEN, "");
  return rest === part.trim() ? null : rest;
}

const ONLY_TIME = new RegExp(
  `^${TIME}(?: (?:fifteen|thirty|forty[- ]five))?(?:\\s?[ap]m)?(?: (?:morning|afternoon|evening|night))?(?: (?:at|on) \\S+(?:\\s?[ap]m)?)?(?: instead)?$`,
  "i",
);
/** "Eleven", "Sunday at 2": all it can be is another time for the last thing. */
export const isOnlyTime = (words: string) => ONLY_TIME.test(words.trim());
