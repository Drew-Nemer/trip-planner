/**
 * Which fields of an open form were changed. An edit form sends every field it
 * has, also the ones nobody touched. Two people with the same plan open would
 * undo each other's work that way, so the form names what was changed and the
 * action writes only that.
 */

/** The form field that carries the names. */
export const CHANGED_FIELDS = "_changed";

const says = (form: FormData, name: string) =>
  JSON.stringify(
    form.getAll(name).map((value) => {
      if (typeof value !== "string") return [value.name, value.size];
      return value.trim();
    }),
  );

/** The names of the fields that say something else in one than in the other. */
export function differing(before: FormData, now: FormData): string[] {
  const names = new Set([...before.keys(), ...now.keys()]);
  return [...names].filter((name) => says(before, name) !== says(now, name));
}

/**
 * Tells whether a field was changed. A form that doesn't say, such as one that
 * was open since before there was such a thing, counts as changed throughout.
 */
export function readChanged(form: FormData): (name: string) => boolean {
  const names = form.get(CHANGED_FIELDS);
  if (typeof names !== "string") return () => true;
  const changed = new Set(names.split(" "));
  return (name) => changed.has(name);
}
