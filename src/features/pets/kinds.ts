import { type LucideIcon, Rat } from "lucide-react";
import { PET_ICONS } from "@/components/icons";
import type { PetKind, PetList } from "@/lib/database.types";

type Kind = {
  label: string;
  icon: LucideIcon;
  /** Where each list starts for this animal. Every entry can be edited. */
  starter: Record<PetList, string[]>;
};

/** In the order they are offered when a pet is added. */
export const PET_KINDS: Record<PetKind, Kind> = {
  cat: {
    label: "Cat",
    icon: PET_ICONS.cat,
    starter: {
      sitter: [
        "Food",
        "Treats",
        "Litter",
        "Scoop and bags",
        "Fresh water bowl",
        "Toys",
        "Carrier, left out",
      ],
      travel: [
        "Food",
        "Bowls",
        "Carrier",
        "Travel litter box and litter",
        "Scoop and bags",
        "Harness and leash",
        "Blanket or bed",
        "Toys",
        "Vaccination record",
      ],
    },
  },
  dog: {
    label: "Dog",
    icon: PET_ICONS.dog,
    starter: {
      sitter: [
        "Food",
        "Treats",
        "Leash and harness",
        "Poop bags",
        "Toys and chews",
        "Bed or crate",
        "Towel for wet paws",
      ],
      travel: [
        "Food",
        "Bowls",
        "Treats",
        "Leash and harness",
        "Poop bags",
        "Bed or blanket",
        "Toys and chews",
        "Towel",
        "Crate or car harness",
        "Vaccination record",
      ],
    },
  },
  rabbit: {
    label: "Rabbit",
    icon: PET_ICONS.rabbit,
    starter: {
      sitter: [
        "Hay",
        "Pellets",
        "Fresh greens",
        "Litter",
        "Water bottle or bowl",
        "Chew toys",
        "Carrier, left out",
      ],
      travel: [
        "Hay",
        "Pellets",
        "Carrier",
        "Travel pen",
        "Litter tray and litter",
        "Water bottle",
        "Blanket",
        "Chew toys",
      ],
    },
  },
  small: {
    // Guinea pigs, hamsters, gerbils and the like.
    label: "Small pet",
    icon: Rat,
    starter: {
      sitter: [
        "Hay",
        "Pellets",
        "Fresh veg",
        "Bedding",
        "Water bottle",
        "Chew toys",
      ],
      travel: [
        "Hay",
        "Pellets",
        "Travel cage",
        "Bedding",
        "Water bottle",
        "Hideout",
        "Chew toys",
      ],
    },
  },
  bird: {
    label: "Bird",
    icon: PET_ICONS.bird,
    starter: {
      sitter: [
        "Seed or pellets",
        "Fresh fruit and veg",
        "Cage liners",
        "Water dish",
        "Treats",
        "Cage cover",
      ],
      travel: [
        "Seed or pellets",
        "Travel cage",
        "Cage cover",
        "Water dish",
        "Perch",
        "Treats",
      ],
    },
  },
  fish: {
    label: "Fish",
    icon: PET_ICONS.fish,
    starter: {
      sitter: [
        "Food, portioned by day",
        "Water conditioner",
        "Top-up water",
        "Net",
      ],
      // Fish stay home.
      travel: [],
    },
  },
  reptile: {
    label: "Reptile",
    icon: PET_ICONS.reptile,
    starter: {
      sitter: [
        "Food",
        "Supplement powder",
        "Water dish",
        "Misting bottle",
        "Spare bulb",
        "Substrate",
      ],
      travel: [
        "Travel enclosure",
        "Heat pack",
        "Food",
        "Water dish",
        "Misting bottle",
        "Thermometer",
      ],
    },
  },
  other: {
    label: "Other",
    icon: PET_ICONS.other,
    starter: {
      sitter: ["Food", "Treats", "Fresh water", "Bedding"],
      travel: ["Food", "Bowls", "Carrier", "Bedding", "Vaccination record"],
    },
  },
};

export const PET_KIND_VALUES = Object.keys(PET_KINDS) as PetKind[];
