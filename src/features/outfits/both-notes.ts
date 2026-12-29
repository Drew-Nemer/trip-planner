/** The one stretch of words that changed: from, up to, and what stands there now. */
type Edit = { from: number; to: number; now: string[] };

const wordsOf = (text: string) => text.split(/(\s+)/).filter(Boolean);

function editOf(was: string[], now: string[]): Edit {
  const most = Math.min(was.length, now.length);
  let from = 0;
  while (from < most && was[from] === now[from]) from++;
  let end = 0;
  while (end < most - from && was.at(-1 - end) === now.at(-1 - end)) end++;
  return {
    from,
    to: was.length - end,
    now: now.slice(from, now.length - end),
  };
}

/**
 * One note after two people changed it at the same time: what is saved now,
 * with what the second one changed in the note they saw. Where both wrote in
 * the same spot, both stay, one under the other.
 */
export function bothNotes(was: string, mine: string, saved: string): string {
  if (saved === was || saved === mine) return mine;
  if (mine === was) return saved;
  // Taken away by both, or emptied by one: what the other wrote stays.
  if (!mine) return saved;
  if (!saved) return mine;
  const words = wordsOf(was);
  const [theirs, own] = [saved, mine].map((text) =>
    editOf(words, wordsOf(text)),
  );
  const isApart = theirs.to < own.from || own.to < theirs.from;
  if (!isApart) return `${saved}\n${mine}`;
  const both = [...words];
  // The later one first, so that the earlier one's place still counts.
  for (const { from, to, now } of [theirs, own].sort((a, b) => b.from - a.from))
    both.splice(from, to - from, ...now);
  return both.join("");
}
