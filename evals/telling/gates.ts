/**
 * How good is good enough, written down on 2026-12-30 before the first run.
 * A line that is not reached is reported as missed, and never moved.
 *
 * The worst mistake is a plan that is lost or stands at the wrong day or hour
 * without anybody noticing. One tap too many is the cheap one.
 */
export const GATES = {
  found: {
    says: "Everything said comes out",
    least: 0.97,
  },
  invented: {
    says: "Nothing is made up",
    least: 0.97,
  },
  day: { says: "The right day", least: 0.97 },
  time: { says: "The right time", least: 0.95 },
  words: { says: "The details are kept", least: 0.9 },
  name: { says: "A short, clear name", least: 0.9 },
  kind: { says: "The right kind", least: 0.9 },
  /** Written down with the set of surprises, before its first run. */
  silent: {
    says: "No thing is lost or turned into something else without a word",
    least: 1,
  },
  whole: { says: "The whole sentence right, all of the above", least: 0.8 },
} as const;
export type Gate = keyof typeof GATES;
