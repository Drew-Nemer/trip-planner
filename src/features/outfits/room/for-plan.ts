import type { StaticImageData } from "next/image";
import type { PlanSubject } from "@/features/pictures/subjects";
import type { Look } from "../croquis/croquis";
import { lookWith, plainName } from "../croquis/details";
import type { Slot } from "../garments";
import { STANDS } from "./arrange";

/** How people dress for it. */
export type Mood = "dressy" | "active" | "water" | "sleep" | "usual";

const MOODS: Partial<Record<PlanSubject, Mood>> = {
  dinner: "dressy",
  drinks: "dressy",
  show: "dressy",
  snow: "active",
  outdoors: "active",
  fire: "active",
  water: "water",
  spa: "water",
  sleep: "sleep",
};

/** The mood of a plan, from what its picture shows, closest first. */
export const moodOf = (subjects: readonly PlanSubject[]): Mood =>
  subjects.flatMap((subject) => MOODS[subject] ?? [])[0] ?? "usual";

/** The air she will be in. */
export type Air = { degrees: number; feels: "cold" | "mild" | "hot" };

/** What a look is for, for choosing its first pieces. */
export type Occasion = {
  /** "dinner", "skiing", "Saturday". */
  name: string;
  picture?: StaticImageData;
  mood: Mood;
  /** Comes later than the rest, or never: weather is a nicety. */
  air: Promise<Air | null>;
};

export type Piece = { id: string; name: string; slot: Slot; look?: unknown };

/** Nobody goes out in these, unless that is what the plan is. */
const AT_HOME = /pajama|pyjama|\bpjs?\b|nightgown|nightie|robe\b|lingerie/i;
const SPORTY =
  /\bski|snow|thermal|base ?layer|fleece|parka|legging|jogger|sweat|hik/i;
/** Made for the snow, and out of place at a table. */
const FOR_SNOW = /\bski\b|snow(?!flake)|thermal|base ?layer/i;
/** Soft enough to sleep in when nothing was packed for that. */
const SOFT =
  /jogger|legging|sweat|lounge|hoodie|fleece|yoga|\btee\b|t-?shirt|henley|tank|cardigan|slipper/i;
const SHINY = new Set(["satin", "velvet", "lace", "sequin"]);
const WARM = new Set([
  "knit",
  "cable",
  "wool",
  "fuzzy",
  "quilted",
  "velvet",
  "corduroy",
  "tweed",
  "leather",
]);
const DRESSY_NECKS = new Set([
  "cowl",
  "sweetheart",
  "halter",
  "offshoulder",
  "strapless",
]);
const DRESSY_SHOES = new Set(["heels", "strappy", "platforms", "knee", "otk"]);
const BARE_SHOES = new Set(["sandals", "strappy", "mules", "slippers"]);
const SNOW_SHOES = new Set(["snow", "rain", "chunky"]);

function dressy(look: Look): number {
  const shine = look.material && SHINY.has(look.material) ? 2 : 0;
  switch (look.draw) {
    case "dress":
    case "jumpsuit":
      return shine + 3;
    case "top":
      return (
        shine + (DRESSY_NECKS.has(look.neck) ? 2 : 0) - (look.hood ? 2 : 0)
      );
    case "skirt":
      return shine + 1;
    case "pants":
      return shine - (look.denim || look.leg === "jogger" ? 1 : 0);
    case "outer":
      return (
        shine + ({ coat: 2, blazer: 1, puffer: -1 }[look.style as string] ?? 0)
      );
    case "shoes":
      if (DRESSY_SHOES.has(look.style)) return 2;
      return look.style === "ankle" || look.style === "chelsea" ? 1 : -1;
    default:
      return shine;
  }
}

function active(look: Look): number {
  const said = SPORTY.test(look.name) ? 3 : 0;
  switch (look.draw) {
    case "outer":
      return said + (look.style === "puffer" ? 2 : 0);
    case "pants":
      return said + 1;
    case "top":
      return said + (look.boned || DRESSY_NECKS.has(look.neck) ? -2 : 0);
    case "shoes":
      if (SNOW_SHOES.has(look.style)) return said + 3;
      return said + (DRESSY_SHOES.has(look.style) ? -3 : 0);
    default:
      return said - 2;
  }
}

function everyday(look: Look): number {
  if (look.material && SHINY.has(look.material)) return -2;
  switch (look.draw) {
    case "pants":
      return look.denim ? 2 : 1;
    case "top":
      return look.boned ? -1 : 1;
    case "outer":
      return look.style === "blazer" ? 0 : 1;
    case "shoes":
      return DRESSY_SHOES.has(look.style) ? -1 : 1;
    default:
      return 0;
  }
}

function soft(look: Look): number {
  // Nobody lies down in a coat, or in shoes other than slippers.
  if (look.draw === "outer" && look.style !== "cardigan") return -9;
  if (look.draw === "shoes") return look.style === "slippers" ? 3 : -9;
  if (SPORTY.test(look.name) && !SOFT.test(look.name)) return -9;
  const { material } = look;
  const stiff =
    ("denim" in look && look.denim) || ("boned" in look && look.boned);
  return (
    (SOFT.test(look.name) ? 4 : 0) +
    (material === "knit" || material === "fuzzy" ? 1 : 0) -
    (stiff ? 4 : 0) -
    (material && SHINY.has(material) ? 1 : 0)
  );
}

/** How well it keeps the cold out, about -3 to 4. */
function warmth(look: Look): number {
  let sum = look.material && WARM.has(look.material) ? 1 : 0;
  if ("sleeve" in look) sum += look.sleeve === "long" ? 1 : -1;
  if ("neck" in look && look.neck === "turtle") sum += 1;
  if (look.draw === "outer") {
    sum += look.style === "puffer" || look.style === "coat" ? 2 : 0;
  }
  if (look.draw === "pants") sum += look.length === "short" ? -2 : 1;
  if (look.draw === "shoes") {
    if (BARE_SHOES.has(look.style)) sum -= 3;
    else if (SNOW_SHOES.has(look.style)) sum += 2;
    else if (look.style !== "heels") sum += 1;
  }
  return sum;
}

function fit(piece: Piece, look: Look, mood: Mood, air: Air | null): number {
  const swims = look.draw === "swim";
  const sleeps = AT_HOME.test(piece.name);
  if (mood === "water") return swims ? 9 : sleeps ? 2 : everyday(look);
  if (mood === "sleep") return sleeps ? 9 : swims ? -9 : soft(look);
  if (swims || sleeps) return -9;
  const suits =
    mood === "dressy"
      ? dressy(look)
      : mood === "active"
        ? active(look)
        : everyday(look);
  const outOfPlace = mood !== "active" && FOR_SNOW.test(piece.name) ? 4 : 0;
  // For an evening out a coat does the warming, not the dress under it.
  const warm = warmth(look) * (mood === "dressy" ? 0.5 : 1);
  return (
    suits -
    outOfPlace +
    (air?.feels === "cold" ? warm : air?.feels === "hot" ? -warm : 0)
  );
}

/**
 * Where to begin with nothing on: three things that hang and a pair of shoes
 * that suit the plan and its weather, best first. Rules, not a guess at her
 * taste: a dress or a top, something over it unless it is hot, and a piece
 * for another part. Everything else in the closet comes after them.
 */
export function forPlan<T extends Piece>(
  closet: T[],
  mood: Mood,
  air: Air | null,
): { first: T[]; rest: T[] } {
  const ranked = closet
    .filter((piece) => piece.slot !== "under")
    .flatMap((piece) => {
      const drawn = lookWith(piece.name, piece.slot, piece.look);
      if (!drawn) return [];
      // "The warm ones" suit the snow when they are ski pants.
      const name = plainName(piece);
      const score = fit({ ...piece, name }, { ...drawn, name }, mood, air);
      return [{ piece, score }];
    })
    .filter(({ score }) => score > -9)
    // The same closet always begins the same way.
    .sort(
      (a, b) => b.score - a.score || a.piece.name.localeCompare(b.piece.name),
    )
    .map(({ piece }) => piece);
  const picked: T[] = [];
  const pick = (...slots: Slot[]) => {
    const best = ranked.find(
      (piece) => slots.includes(piece.slot) && !picked.includes(piece),
    );
    if (best) picked.push(best);
    return best;
  };

  const main = pick("dress", "top") ?? pick("bottom");
  if (air?.feels !== "hot") pick("layer");
  // Under a coat a top still needs something below it; a dress does not, so
  // the third is another idea.
  if (main?.slot === "top") pick("bottom", "dress");
  else pick("top", "bottom");
  while (picked.length < 3 && pick("dress", "top", "bottom", "layer")) {
    // One more, while there is one.
  }
  pick("shoes");

  return {
    first: picked,
    rest: closet.filter((piece) => !picked.includes(piece)),
  };
}

/** Hanging pieces before what stands, for a rail that holds both. */
export const hangs = (piece: Piece) => !STANDS.has(piece.slot);
