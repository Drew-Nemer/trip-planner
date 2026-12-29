import { type Cut, type Look, lookFor } from "./croquis";

const TEE = lookFor("white tee", "top");
const TROUSERS = lookFor("stone slim trousers", "bottom");
const SKIRT = lookFor("stone mini skirt", "bottom");

/** A whole look by itself: nothing plain goes with it. */
const WHOLE: ReadonlySet<Cut["draw"]> = new Set(["dress", "jumpsuit", "set"]);

/** Open at the chest even when done up, so a tee goes under these. */
const LAPELS = new Set(["blazer", "coat"]);

/**
 * The plain clothes someone stands in where a look has nothing yet: nobody is
 * ever shown without clothes. They belong to the drawing alone. A swimsuit is
 * a look as it is, and a jacket that closes at the neck is drawn done up.
 */
export function plainFor(looks: readonly Look[]): Look[] {
  const wears = (test: (look: Look) => boolean) => looks.some(test);
  if (wears(({ draw }) => WHOLE.has(draw))) return [];
  const swims = (part: "top" | "bottoms") =>
    wears(
      (look) =>
        look.draw === "swim" && (look.style === part || !isHalf(look.style)),
    );
  const top =
    swims("top") ||
    wears(
      (look) =>
        look.draw === "top" ||
        (look.draw === "outer" && !LAPELS.has(look.style)),
    );
  const bottom =
    swims("bottoms") ||
    wears(
      (look) =>
        look.draw === "pants" ||
        look.draw === "skirt" ||
        // A tunic comes down far enough.
        (look.draw === "top" && look.length === "long"),
    );
  // Trousers would hide the tights she just put on.
  const legs = wears(({ draw }) => draw === "tights") ? SKIRT : TROUSERS;
  return [top ? null : TEE, bottom ? null : legs].filter(
    (look) => look !== null,
  );
}

const isHalf = (style: string) => style === "top" || style === "bottoms";
