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

/** Whether these words stand in it, all of them and in this order. */
const holds = (all: string[], some: string[]) =>
  all.some((_, at) => some.every((word, next) => all[at + next] === word));

/** Whether one changed all that the other did, and wrote the same there. */
const covers = (one: Edit, other: Edit) =>
  one.from <= other.from && one.to >= other.to && holds(one.now, other.now);

/** The words with both changes made. They may touch, but not overlap. */
function withBoth(words: string[], one: Edit, other: Edit): string {
  const [first, second] = [one, other].sort(
    (a, b) => a.from - b.from || a.to - b.to,
  );
  return [
    ...words.slice(0, first.from),
    ...first.now,
    ...words.slice(first.to, second.from),
    ...second.now,
    ...words.slice(second.to),
  ].join("");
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
  const [all, allOwn] = [saved, mine].map(wordsOf);
  const [theirs, own] = [all, allOwn].map((now) => editOf(words, now));
  const isApart = theirs.to < own.from || own.to < theirs.from;
  if (!isApart) {
    // Typed on after a save whose answer got lost: what is saved is their own.
    if (covers(own, theirs) || holds(allOwn, all)) return mine;
    if (covers(theirs, own) || holds(all, allOwn)) return saved;
    // Both wrote more at the end of it, so what was there stands once.
    const isMore = own.from === words.length && theirs.from === words.length;
    return `${saved}\n${isMore ? own.now.join("").trimStart() : mine}`;
  }
  return withBoth(words, theirs, own);
}

/**
 * The note with one change taken out of it again, for Undo: `mine` is what
 * that change made of `was`. What was written since stays. Null when the two
 * can't be told apart any more.
 */
export function takenOut(
  was: string,
  mine: string,
  saved: string,
): string | null {
  if (saved === mine || saved === was) return was;
  const words = wordsOf(mine);
  const [back, since] = [was, saved].map((text) =>
    editOf(words, wordsOf(text)),
  );
  const isApart = since.from >= back.to || since.to <= back.from;
  return isApart ? withBoth(words, back, since).trim() : null;
}
