/**
 * Puts the words read off a screenshot the way an email has them, so that the
 * same rules can read both: without the phone's own clock, and with the lines
 * whole that were only broken because the screen is narrow.
 */

/** "9:41 5G", at the very top. With AM or PM it may be the booking's time. */
const STATUS_BAR = /^\s*\d{1,2}:\d{2}\b(?!\s*[ap]\.?m)[^\n]{0,14}(?:\n|$)/i;

/** What a sentence or an address doesn't end with. */
const GOES_ON = /(?:,|\b(?:at|on|of|the|to|for|and|from|in|by|with|a))$/i;
/** "Mont-Tremblant, QC" and, on the next line, "J8E 1T1" or "05672". */
const STATE_AT_END = /, [A-Z]{2}$/;
const POSTCODE = /^(?:\d{5}\b|[A-Z]\d[A-Z] ?\d[A-Z]\d\b)/;

/** "Mont-" and "Tremblant". */
const HYPHEN_AT_END = /\p{L}-$/u;

const isBroken = (line: string, next: string) =>
  next !== "" &&
  (GOES_ON.test(line) || (STATE_AT_END.test(line) && POSTCODE.test(next)));

export function asInMail(read: string): string {
  const lines = read
    .replace(STATUS_BAR, "")
    // The French "l'" looks like a capital I to the reader: "I'Exemple".
    .replace(/(?<!\p{L})[I|]['’](?=\p{Lu})/gu, "l'")
    .split("\n")
    .map((line) => line.replace(/\s+/g, " ").trim());
  const whole: string[] = [];
  for (const line of lines) {
    const before = whole.at(-1);
    if (before && HYPHEN_AT_END.test(before) && /^\p{L}/u.test(line)) {
      whole[whole.length - 1] = before + line;
    } else if (before && isBroken(before, line)) {
      whole[whole.length - 1] = `${before} ${line}`;
    } else {
      whole.push(line);
    }
  }
  return whole
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}
