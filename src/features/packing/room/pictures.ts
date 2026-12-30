import type { StaticImageData } from "next/image";
import type { Bag } from "@/lib/database.types";
import { type BagKind, readKind } from "../bags";
import bed from "./pictures/bed.webp";
import roomTall from "./pictures/room-tall.webp";
import roomWide from "./pictures/room-wide.webp";

// Our own drawings, made with the design thread's scene. They are imported
// rather than put in `public/`, because the app keeps a copy of imported files
// for when there is no signal.

/** The window and the quilt: behind an open bag, and behind all the bags. */
export const ROOM = { tall: roomTall, wide: roomWide, bed } as const;

/** The kinds that open as themselves. The others open as a suitcase does. */
const OWN_SHAPE: BagKind[] = [
  "duffel",
  "backpack",
  "handbag",
  "tote",
  "garment",
];
/** What each kind is made of without a color, so it opens as it stands. */
const UNCOLORED: Partial<Record<BagKind, string>> = {
  suitcase: "leather",
  carry_on: "yellow",
  duffel: "olive",
  backpack: "blue",
  handbag: "rose",
  garment: "slate",
};

/**
 * The open bags, as `<shape>-<tall or wide>-<color>`. Inside they are all the
 * same, but for the garment bag, so things lie in the same places.
 */
const OPEN = import.meta.glob<StaticImageData>(
  "./pictures/{case,duffel,backpack,handbag,tote,garment}-{tall,wide}-*.webp",
  { eager: true, import: "default" },
);

/** A bag opened, in its own shape and color. */
export function openBag(bag: Pick<Bag, "kind" | "color">) {
  const kind = readKind(bag.kind);
  const shape = OWN_SHAPE.includes(kind) ? kind : "case";
  const find = (size: "tall" | "wide", color: string) =>
    OPEN[`./pictures/${shape}-${size}-${color}.webp`];
  const color =
    bag.color && find("tall", bag.color)
      ? bag.color
      : (UNCOLORED[kind] ?? "plain");
  return { tall: find("tall", color), wide: find("wide", color) };
}
