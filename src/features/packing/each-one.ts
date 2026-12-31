import { NUMBER_WORDS } from "./dictated";
import { isKnownThing, isLook } from "./words";

const NUMBER = `${Object.keys(NUMBER_WORDS).join("|")}|\\d`;
const THING = "\\p{L}+(?:\\s+\\p{L}+)?";
/** "A nude one" and "one nude". */
const EACH = `(?:an?|the)\\s+(${THING})\\s+one(?!\\p{L})|one\\s+(\\p{L}+)`;
const SO_MANY = new RegExp(
  `(?<!\\S)(${NUMBER})\\s+(${THING})[\\s,:]+((?:(?:and\\s+)?(?:${EACH})(?:[\\s,]+|$))+)(?:and\\s+)?`,
  "giu",
);

/** One of these is said like many of them: "blue jeans". */
const ALWAYS_MANY =
  /(?:jeans|pants|leggings|tights|shorts|trousers|joggers|overalls|pajamas|boots|shoes|heels|flats|sneakers|sandals|slippers|loafers|socks|stockings|gloves|mittens|earrings|glasses|goggles)$/i;
const oneOf = (things: string) =>
  ALWAYS_MANY.test(things)
    ? things
    : things
        .replace(/arves$/i, "arf")
        .replace(/(ss|sh|ch|x)es$/i, "$1")
        .replace(/([^s])s$/i, "$1");

/**
 * "Two bras a nude one and a black one" is a nude bra and a black bra. Only
 * when each of them is described: of "three bras, a red one" two would be
 * missing.
 */
export const eachOne = (line: string): string =>
  line.replace(SO_MANY, (said, number, things, all, ...rest) => {
    const looks = [...all.matchAll(new RegExp(EACH, "giu"))].map(
      ([, before, after]): string => before ?? after,
    );
    const many = NUMBER_WORDS[number.toLowerCase()] ?? Number(number);
    const isClear =
      looks.length > 1 &&
      looks.length === many &&
      looks.every((look) => isLook(look.split(/\s+/).at(-1) ?? "")) &&
      isKnownThing(things);
    if (!isClear) return said;
    // Behind the groups come where it starts and the whole line.
    const isLast = rest.at(-2) + said.length === line.length;
    const each = looks.map((look) => `${look} ${oneOf(things)}`).join(", ");
    return isLast ? each : `${each}, `;
  });
