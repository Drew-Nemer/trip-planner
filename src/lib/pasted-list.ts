/** What other apps put in front of a line: "- ", "• ", "* [x] ", "☐ ", "3. ". */
const MARK =
  /^\s*(?:[-*+•◦▪‣·–—]\s*)?(?:\[[ xX]?\]\s*|[☐☑☒✓✔✅⬜]\uFE0F?\s*)?(?:\d{1,3}[.)]\s+)?/u;

/** "Clothes:", "# Clothes" and "**Clothes**" name what follows. */
const HEADING = /^(?:#{1,6}\s.*|\*\*[^*]+\*\*:?|.*:)$/;

/** Lines longer than this are sentences, not things on a list. */
const LONGEST = 80;
/** More than this was not meant for a packing list. */
const MOST = 200;

/**
 * The lines of a list copied from Notes, a message or another app, without
 * their bullets, boxes and numbers, headings left out and nothing twice. Null
 * when it is not a list: one line, or running text.
 *
 * A one-line box needs this, because a browser joins the lines of what is
 * pasted into one: "Socks", "Charger" and "Passport" would become one thing.
 */
export function readPastedList(text: string): string[] | null {
  const lines = text
    .split(/\r\n|[\n\r\u2028\u2029]/)
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length < 2 || lines.length > MOST) return null;
  const things = lines
    .filter((line) => !HEADING.test(line))
    .map((line) => line.replace(MARK, "").trim())
    .filter(Boolean);
  if (things.length < 2) return null;
  if (things.some((thing) => thing.length > LONGEST)) return null;
  const seen = new Set<string>();
  return things.filter((thing) => {
    const name = thing.toLowerCase();
    return !seen.has(name) && seen.add(name);
  });
}
