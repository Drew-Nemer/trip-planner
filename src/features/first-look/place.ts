/** Words for what someone does somewhere, or for how long, not for where. */
const DOING =
  /\b(?:ski|skiing|snowboard|snowboarding|snowshoeing|sledding|surf|surfing|snorkeling|diving|sailing|kayaking|fishing|hike|hikes|hiking|camping|climbing|shopping|museums?|galleries|theater|beach|spa|wine tasting|sightseeing|road trip|trip|weekend|week|getaway|vacation|holidays?|honeymoon|wedding|birthday|anniversary|conference|with (?:friends|family))\b/i;

/**
 * Where the trip goes, out of one typed line: "Stowe, skiing" is Stowe. The
 * whole line stays the trip's name; only this part is looked up on the map.
 */
export function placeIn(typed: string): string {
  const parts = typed
    .split(",")
    .map((part) => part.trim())
    .filter(Boolean);
  const [first = "", ...more] = parts;
  // "Weekend in New York". A name with "in" inside it has nothing to do there.
  const [, doing, where] = /^(.+?) (?:in|at|near|to) (.+)$/i.exec(first) ?? [];
  return [
    doing && DOING.test(doing) ? where : first,
    // Only what comes after the place can be left out: Miami Beach is a place.
    ...more.filter((part) => !DOING.test(part)),
  ].join(", ");
}

/** The typed line as the trip's name. It stands there as large as a title. */
export function asName(typed: string): string {
  const name = typed.trim();
  return name.charAt(0).toUpperCase() + name.slice(1);
}

/** The form of "Where to?" as a new trip is saved: a name and its first stop. */
export function asTripForm(formData: FormData): FormData {
  const typed = formData.get("place");
  if (typeof typed === "string") {
    const name = asName(typed);
    formData.set("name", name.slice(0, 80));
    formData.set("place", placeIn(name));
  }
  formData.set("notes", "");
  return formData;
}
