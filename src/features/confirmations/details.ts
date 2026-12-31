import type { Found } from "./dates";
import type { ReadPlan } from "./read";

/**
 * The details any confirmation can carry, whatever it is for: its number, a
 * phone number, an address, a link and a name.
 */

const isShouting = (text: string) => !/[a-z]/.test(text);

/** "NEW YORK (PENN STATION), NY" as "New York (Penn Station), NY". */
export function titled(text: string): string {
  if (!isShouting(text)) return text.trim();
  return text
    .toLowerCase()
    .replace(
      /(^|[\s(/-])([a-z])/g,
      (_, lead, letter) => lead + letter.toUpperCase(),
    )
    .replace(/ (?:At|Of|The|And|In|On)(?= )/g, (word) => word.toLowerCase())
    .replace(/\bNyc\b/, "NYC")
    .replace(/, ([a-z]{2})$/i, (_, state) => `, ${state.toUpperCase()}`)
    .trim();
}

export const clip = (text: string | null, max: number) =>
  text ? text.trim().slice(0, max).trim() || null : null;

/** The booking's own number or code. */
export function findConfirmation(text: string): string | null {
  const label =
    /\b(?:confirmation|reservation|booking|record locator|itinerary|order|reference|conf\b\.?|pnr)(?![a-z])/gi;
  const qualifier =
    "(?:number|code|no\\.?|num\\.?|id|locator|reference|ref\\.?)";
  // Each label is tried on its own, so "Order Confirmation #W482" is read
  // from "Confirmation" after "Order" turns out to be followed by a word.
  const afterLabels = [...text.matchAll(label)].map((match) =>
    text.slice(
      match.index + match[0].length,
      match.index + match[0].length + 60,
    ),
  );
  // With a digit in it, a code is unmistakable.
  const numbered = new RegExp(
    `^\\s*${qualifier}?\\s*(?:is\\b)?[\\s:#-]*([A-Za-z0-9][A-Za-z0-9./-]{3,19})(?![A-Za-z0-9])`,
    "i",
  );
  // "3184 220 117" is one number, set in groups.
  const grouped = new RegExp(
    `^\\s*${qualifier}?\\s*[:#-]?\\s*(\\d{3,4}(?: \\d{3,4}){2,3})(?![\\w/:-])`,
    "i",
  );
  for (const rest of afterLabels) {
    const inGroups = grouped.exec(rest)?.[1].replaceAll(" ", "");
    if (inGroups) return inGroups;
    const code = numbered.exec(rest)?.[1].replace(/\.$/, "");
    const looksLikeCode =
      code !== undefined &&
      /\d/.test(code) &&
      code === code.toUpperCase() &&
      !/^\d{4}-\d{2}-\d{2}$/.test(code) &&
      !/^\d{1,2}[-./]\d{1,2}[-./]\d{2,4}$/.test(code);
    if (looksLikeCode) return code;
  }
  // Airline codes are often six letters, which only count when labelled.
  const lettered = new RegExp(
    `^\\s*(?:${qualifier}\\s*(?:is\\b)?|is\\b|[:#-])[\\s:#-]*([A-Za-z]{6})\\b`,
    "i",
  );
  for (const rest of afterLabels) {
    const code = lettered.exec(rest)?.[1];
    if (code && code === code.toUpperCase()) return code;
  }
  return null;
}

/** A phone number, and not the booking's own number set in groups of three. */
export function findPhone(text: string): string | null {
  const digits = (value: string | null) => value?.replace(/\D/g, "");
  const booking = digits(findConfirmation(text));
  const numbers = text.matchAll(
    // One from abroad starts with its country: "+33 1 40 00 01 42".
    // The "1" that ends a postcode on the line above is no part of it.
    /(?:(?<!\w)\+?1[\s.-]?)?\(?\b\d{3}\)?[\s.-]\d{3}[\s.-]\d{4}\b|\+[2-9]\d{0,2}(?:[ .()-]{0,2}\d){7,12}\b/g,
  );
  for (const [number] of numbers) {
    if (digits(number) !== booking) return number;
  }
  return null;
}

/** A state by its two letters, or written out as hotels do. */
export const STATE =
  "(?:[A-Z]{2}\\b|Alabama|Alaska|Arizona|Arkansas|California|Colorado|Connecticut|Delaware|Florida|Georgia|Hawaii|Idaho|Illinois|Indiana|Iowa|Kansas|Kentucky|Louisiana|Maine|Maryland|Massachusetts|Michigan|Minnesota|Mississippi|Missouri|Montana|Nebraska|Nevada|New Hampshire|New Jersey|New Mexico|New York|North Carolina|North Dakota|Ohio|Oklahoma|Oregon|Pennsylvania|Rhode Island|South Carolina|South Dakota|Tennessee|Texas|Utah|Vermont|Virginia|Washington|West Virginia|Wisconsin|Wyoming)";

const STREET =
  "(?:Road|Rd|Street|St|Avenue(?: [A-Z]\\b(?! ?[a-z]))?|Ave|Boulevard|Blvd|Drive|Dr|Lane|Ln|Way|Highway|Hwy|Route|Rte|Court|Ct|Place|Pl|Parkway|Pkwy|Trail|Trl|Square|Sq|Circle|Cir|Terrace|Turnpike|Pike|Plaza|Broadway)";

// "9, rue Exemple, 75009 Paris", or the postcode on the line below. In Quebec
// "18 Chemin de l'Exemple, Mont-Tremblant, QC".
const FRENCH_STREET =
  /\b\d{1,4}(?: ?(?:bis|ter))?,? (?:[Rr]ue|[Aa]venue|[Bb]oulevard|[Pp]lace|[Qq]uai|[Ii]mpasse|[Cc]hemin|[Cc]ôte|[Rr]ang)(?: (?:d[eu]s?|la|les?|l'|d'|et|\p{Lu})[\p{L}'.-]*){1,7}/u;
const FRENCH_TOWN =
  /^,?\s+(?:\d{5} \p{Lu}[\p{L}'-]+(?: \p{Lu}[\p{L}'-]+)*|\p{Lu}[\p{L}'-]+(?: [\p{L}'-]+){0,4}, [A-Z]{2}\b(?: [A-Z]\d[A-Z] ?\d[A-Z]\d\b)?)/u;

function findFrenchAddress(text: string): Found<string> | null {
  const street = FRENCH_STREET.exec(text);
  if (!street) return null;
  const end = street.index + street[0].length;
  const town = FRENCH_TOWN.exec(text.slice(end));
  return {
    value: street[0] + (town?.[0].replace(/^,?\s*\n/, ", ") ?? ""),
    index: street.index,
    end,
  };
}

/** A street address, with its town and state when they follow it. */
export function findAddress(text: string): string | null {
  const street = new RegExp(
    `\\b\\d{1,6} +(?:[A-Za-z0-9.'-]+ +){0,5}?${STREET}\\b\\.?(?: +(?:N|S|E|W|NE|NW|SE|SW)\\b)?(?:,? *(?:Suite|Ste|Unit|#) *[A-Za-z0-9-]+)?`,
  );
  const match = street.exec(text);
  const french = findFrenchAddress(text);
  if (!match) return french?.value ?? null;
  const rest = text.slice(match.index + match[0].length);
  const town = new RegExp(
    `^[,|•·\\s]*([A-Za-z .'-]{2,40}),\\s*(${STATE})(?:,?\\s+(\\d{5}))?`,
  ).exec(rest);
  // Whichever comes first: a company's own address is in the small print.
  if (
    french &&
    (french.index < match.index || (french.index === match.index && !town))
  ) {
    return french.value;
  }
  const address = town
    ? `${match[0]}, ${town[1].trim()}, ${town[2]}${town[3] ? ` ${town[3]}` : ""}`
    : match[0];
  return address.replace(/\s+/g, " ").trim();
}

export function findLink(text: string): string | null {
  return text.match(/https?:\/\/[^\s<>"')]+/i)?.[0] ?? null;
}

export const DAY_OR_MONTH =
  "mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?|jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?";
// A date, or a word that starts a sentence about the booking. "Sun Valley
// Lodge" and "Marriott" are names: only a day or month followed by more of a
// date, or by nothing, is not.
export const NOT_A_NAME = new RegExp(
  `^(?:(?:${DAY_OR_MONTH})\\b[\\s,.]*(?:\\d|$|(?:${DAY_OR_MONTH})\\b)|(?:you|your|the following|tonight|today|tomorrow)\\b)`,
  "i",
);

/** The first of the patterns to find a believable name. */
export function nameFrom(text: string, patterns: RegExp[]): string | null {
  for (const pattern of patterns) {
    const name = pattern
      .exec(text)?.[1]
      ?.trim()
      .replace(/[\s,.!:-]+$/, "")
      // "at the Fieldstone Lodge" is Fieldstone Lodge; "The Snowline Inn"
      // keeps its capital The.
      .replace(/^the\s+/, "");
    // "12 Saturday" out of "for 12 Saturday" is no name either.
    const words = name?.replace(/^\d+\s+/, "") ?? "";
    if (name && name.length >= 2 && !NOT_A_NAME.test(words)) return name;
  }
  return null;
}

export const blank: Omit<ReadPlan, "title" | "category"> = {
  day: null,
  start_time: null,
  end_time: null,
  end_day: null,
  location: null,
  confirmation: null,
  phone: null,
  url: null,
  entry: null,
  entry_ready: false,
  notes: null,
  cancel_day: null,
  cancel_time: null,
};

/** Trims every field to what a plan can hold. */
export function tidy(plan: ReadPlan): ReadPlan {
  return {
    ...plan,
    title: clip(plan.title, 120) ?? "Reservation",
    location: clip(plan.location, 300),
    confirmation: clip(plan.confirmation, 80),
    phone: clip(plan.phone, 40),
    url: plan.url && plan.url.length <= 500 ? plan.url : null,
    entry: clip(plan.entry, 120),
    notes: clip(plan.notes, 2000),
  };
}

/** The name printed on the line over a street address. */
export function nameAboveAddress(text: string): string | null {
  const lines = text.split("\n");
  const at = lines.findIndex(
    (line) => /^\d{1,6} /.test(line) && findAddress(line) !== null,
  );
  const above = lines[at - 1];
  const named =
    above !== undefined &&
    above.length <= 60 &&
    /^[A-Z]/.test(above) &&
    !/[:@|!?]|\d{3}|\b(address|location|directions|details|contact|map|your|confirmed|reservation|booking)\b/i.test(
      above,
    ) &&
    !NOT_A_NAME.test(above);
  return named ? above : null;
}
