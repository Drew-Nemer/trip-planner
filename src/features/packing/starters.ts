import type { PackingCategory } from "@/lib/database.types";
import { fileItem } from "./words";

/** A named handful of things that usually go together, to pick from. */
export type Starter = {
  key: string;
  label: string;
  items: { name: string; category: PackingCategory; quantity?: number }[];
};

const starter = (key: string, label: string, names: string[]): Starter => ({
  key,
  label,
  items: names.map((name) => ({ name, category: fileItem(name).category })),
});

/**
 * The sets offered under the add box. They are the things most often left
 * behind because nobody thinks to write them down.
 */
export const STARTERS: Starter[] = [
  starter("undergarments", "Undergarments", [
    "Underwear",
    "Bras",
    "Socks",
    "Pantyhose",
    "Tights",
    "Shapewear",
    "Strapless bra",
    "Sports bra",
    "Camisole",
    "Slip",
    "Nipple covers",
    "Fashion tape",
    "Pajamas",
  ]),
  starter("toiletries", "Toiletries", [
    "Toiletry bag",
    "Toothbrush",
    "Toothpaste",
    "Floss",
    "Deodorant",
    "Shampoo",
    "Conditioner",
    "Body wash",
    "Face wash",
    "Moisturizer",
    "Sunscreen",
    "Lotion",
    "Lip balm",
    "Razor",
    "Cotton pads",
    "Q-tips",
    "Tampons",
  ]),
  starter("hair-makeup", "Hair and makeup", [
    "Blow dryer",
    "Hairbrush",
    "Curling iron",
    "Straightener",
    "Heat protectant",
    "Hairspray",
    "Dry shampoo",
    "Hair ties",
    "Makeup bag",
    "Makeup remover",
    "Perfume",
  ]),
  starter("health", "Health and glasses", [
    "Medication",
    "Vitamins",
    "Pain reliever",
    "Allergy medicine",
    "Band-aids",
    "Glasses",
    "Sunglasses",
    "Contact lenses",
    "Contact solution",
  ]),
];
