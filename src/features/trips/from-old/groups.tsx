import Image from "next/image";
import type { PickGroup } from "@/features/packing/pick/pick";
import { BagPicture } from "@/features/packing/room/bag-picture";
import { Drawn } from "@/features/packing/room/drawn";
import { bagDrawing } from "@/features/pictures/bag-picture";
import { BUILDINGS } from "@/features/pictures/building-files";
import type { OldThing, WhatCame } from "./what-came";

/** What was on an old trip, each thing with its picture, as it is picked. */
export function groupsOf(came: WhatCame, isSnowy: boolean): PickGroup[] {
  const groups: PickGroup[] = [
    {
      key: "bags",
      label: "Bags",
      inRow: true,
      things: came.bags.map((bag) => ({
        id: bag.id,
        name: bag.name,
        // As large as fits its tile: a pouch is picked as easily as a trunk.
        picture: (
          <BagPicture
            bag={bag}
            height={Math.min(44, 56 / bagDrawing(bag).shape)}
          />
        ),
      })),
    },
    {
      key: "places",
      label: "Go back to",
      line: "Tap where you want to go again.",
      inRow: true,
      things: came.places.map(({ id, name, building }) => ({
        id,
        name,
        picture: (
          <Image
            src={BUILDINGS[building][isSnowy ? "snow" : "day"]}
            alt=""
            sizes="64px"
            draggable={false}
            className="h-12 w-15 object-contain"
          />
        ),
      })),
    },
    ...came.groups.map(({ key, label, things }) => ({
      key,
      label,
      things: things.map(asPickable),
    })),
    { key: "out", label: "Left out", things: came.out.map(asPickable) },
  ];
  return groups.filter(({ things }) => things.length > 0);
}

const asPickable = (thing: OldThing) => ({
  id: thing.id,
  name: thing.name,
  count: thing.quantity,
  note: thing.note,
  owner: thing.owner ?? undefined,
  picture: <Drawn item={thing} />,
});
