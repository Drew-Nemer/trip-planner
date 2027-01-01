/**
 * Some things are said in ways that both readers take for something else. They
 * are turned into words that both know before anything is read, and what comes
 * back is shown in her own words again.
 */

/** Her words, and what was read in their place. */
export type Turn = { from: string; to: string };
export type Turned = { plain: string; turns: Turn[] };

/** How something is asked for, in front of what it is. */
export const ASKS =
  "(?:(?:please|just|also|now|only|so|but|okay|ok|actually|maybe|can you|could you|let's|remember to|don't (?:let me )?forget to|remind me to|make sure (?:to|i|we)|(?:i|we)(?:'m|'ll|'d|'ve|'re)?(?: am| are| will| have| want to| need to| have to| should| would like to| going to| gonna)*),?\\s+)*";
/** Where something new is said, and how it is asked for. */
export const STARTS = `(^\\s*|[.,;!?\\n]\\s*(?:(?:and|but|so|then)\\s+)?|\\s(?:and|but|so|then)\\s+)(${ASKS})`;

/**
 * One way to say it, and what it comes to: null leaves it as it is. The first
 * two of what is found are what stands before it and how it is asked for.
 */
export type SaidSo = [RegExp, (...found: string[]) => string | null];

export function turnedBy(text: string, ways: SaidSo[]): Turned {
  const turns: Turn[] = [];
  const plain = ways.reduce(
    (words, [way, turn]) =>
      words.replace(way, (all: string, before: string, ...found: string[]) => {
        const to = turn(...found.slice(1));
        if (to === null) return all;
        turns.push({ from: all.slice(before.length).trim(), to });
        return `${before}${to}`;
      }),
    text.replace(/[’‘]/g, "'"),
  );
  return turns.length > 0 ? { plain, turns } : { plain: text, turns };
}

/** What comes back in our words for it, in hers again. */
export const inHerWords = <Said extends { said: string }>(
  all: Said[],
  turns: Turn[],
): Said[] =>
  all.map((one) => {
    const said = turns.reduce((words, { from, to }) => {
      const at = words.toLowerCase().indexOf(to.toLowerCase());
      return at < 0
        ? words
        : words.slice(0, at) + from + words.slice(at + to.length);
    }, one.said);
    return said === one.said ? one : { ...one, said };
  });
