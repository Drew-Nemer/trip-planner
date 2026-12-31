/**
 * What the question "Which bag?" is about after these were tapped too. One
 * answer is for all of them, so four quick taps don't leave three behind. A
 * tap on what is asked about already takes that out of the question.
 */
export function askAlso<Some extends { id: string }>(
  now: Some[],
  tapped: Some[],
): Some[] {
  const asked = new Set(now.map(({ id }) => id));
  const more = tapped.filter(({ id }) => !asked.has(id));
  return more.length > 0 ? [...now, ...more] : askLess(now, tapped);
}

/** What is still to ask once these are done. */
export function askLess<Some extends { id: string }>(
  now: Some[],
  done: Some[],
): Some[] {
  const gone = new Set(done.map(({ id }) => id));
  return now.filter(({ id }) => !gone.has(id));
}
