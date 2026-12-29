"use client";

// The pieces drawn for Outfits: names on a shelf, and worn pieces on a curtain.

import { type ReactNode, useState } from "react";
import { Hair } from "@/components/icons";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import type { GarmentShape } from "@/features/outfits/garment-picture/shapes";
import {
  ChoiceCard,
  HangerItem,
  HangerRail,
  Missing,
  NamePlate,
  PieceTile,
} from "../day";
import { DragArea, DragPiece, DropTarget } from "../motion";
import curtain from "./curtain.jpg";
import quilt from "./quilt.jpg";
import shelf from "./shelf.jpg";

function Standing({
  name,
  empty,
  children,
}: {
  name: string;
  empty?: boolean;
  children: ReactNode;
}) {
  return (
    <div className="grid w-24 justify-items-center gap-1.5">
      <div className="relative" aria-hidden>
        {children}
      </div>
      <NamePlate empty={empty}>{name}</NamePlate>
    </div>
  );
}

export function PlateDemo() {
  return (
    <div
      className="flex aspect-[5/3] w-full max-w-[390px] items-end justify-around rounded-2xl bg-cover px-5"
      style={{ backgroundImage: `url(${shelf.src})` }}
    >
      <Standing name="Ski">
        <GarmentPicture shape="puffer" color="#b3262e" size={92} />
      </Standing>
      <Standing name="Dinner at Harrison’s">
        <GarmentPicture shape="dress" color="#2b2b30" size={92} />
        <Missing style={{ top: -12, right: -14 }}>
          <GarmentPicture shape="heel" color="#b3262e" size={20} />
        </Missing>
      </Standing>
      <Standing name="Brunch" empty>
        <span className="mb-6 grid size-9 place-items-center rounded-[12px] bg-foreground font-bold text-background text-xl">
          +
        </span>
      </Standing>
    </div>
  );
}

const COATS: {
  id: string;
  name: string;
  whole: string;
  shape: GarmentShape;
  color: string;
  letter?: string;
}[] = [
  {
    id: "camel",
    name: "Coat",
    whole: "Camel double-breasted wool coat",
    shape: "coat",
    color: "#b98a52",
    letter: "A",
  },
  {
    id: "cardigan",
    name: "Cardigan",
    whole: "Gray cable knit cardigan",
    shape: "cardigan",
    color: "#8d8d94",
    letter: "B",
  },
  {
    id: "blazer",
    name: "Blazer",
    whole: "Black blazer",
    shape: "blazer",
    color: "#2b2b30",
  },
  {
    id: "puffer",
    name: "Puffer",
    whole: "Red puffer jacket",
    shape: "puffer",
    color: "#b3262e",
  },
];

const EXTRAS: {
  id: string;
  name: string;
  shape: GarmentShape;
  color: string;
}[] = [
  { id: "necklace", name: "Necklace", shape: "jewellery", color: "#c9a13b" },
  { id: "scarf", name: "Scarf", shape: "scarf", color: "#b3262e" },
  { id: "beanie", name: "Beanie", shape: "beanie", color: "#4f78ad" },
];

/**
 * What the dressing room is made of: two choices of the look, the piece that
 * is on, worn pieces on the curtain, and the rail under them. A coat can be
 * pulled off the rail and dropped above it, or dropped back.
 */
export function DressingRoom() {
  const [coat, setCoat] = useState<string | null>("camel");
  const [extras, setExtras] = useState<string[]>(["necklace"]);
  const [packed, setPacked] = useState(false);
  const on = COATS.find((one) => one.id === coat);
  return (
    <DragArea
      onDrop={(piece, target) => setCoat(target === "figure" ? piece : null)}
    >
      <div className="grid max-w-3xl grid-cols-1 overflow-hidden rounded-2xl">
        <div
          className="flex items-center justify-between bg-[#7a1f4c] bg-repeat-x px-5 py-6"
          style={{
            backgroundImage: `url(${curtain.src})`,
            backgroundSize: "73px auto",
          }}
        >
          <div className="grid gap-6">
            {COATS.filter((one) => one.letter).map((one, place) => (
              <ChoiceCard
                key={one.id}
                letter={one.letter ?? ""}
                name={one.name}
                toPack={place}
                missing={
                  place > 0 && (
                    <GarmentPicture
                      shape={one.shape}
                      color={one.color}
                      size={20}
                    />
                  )
                }
                chosen={coat === one.id}
                onClick={() => setCoat(one.id)}
              >
                <GarmentPicture
                  shape={one.shape}
                  color={one.color}
                  size={52}
                  className="mt-5"
                />
              </ChoiceCard>
            ))}
          </div>
          <DropTarget
            id="figure"
            accepts={["hanger"]}
            className="grid h-44 w-32 place-items-center rounded-3xl bg-white/85 sm:w-44"
          >
            {on ? (
              <DragPiece
                id={on.id}
                type="worn"
                axis="none"
                hangs
                aria-label={`Take off the ${on.whole}`}
                onActivate={() => setCoat(null)}
              >
                <GarmentPicture shape={on.shape} color={on.color} size={112} />
              </DragPiece>
            ) : (
              <span className="text-muted-foreground text-sm">No coat</span>
            )}
          </DropTarget>
          <div className="grid gap-9 pb-5">
            <PieceTile on="curtain" name="Hair in a bun">
              <Hair className="size-7" />
            </PieceTile>
            <PieceTile
              on="curtain"
              name="Pearl necklace"
              packed={packed}
              onClick={() => setPacked(!packed)}
            >
              <GarmentPicture shape="jewellery" color="#c9a13b" size={42} />
            </PieceTile>
          </div>
        </div>
        <div
          className="grid grid-cols-1 gap-3 bg-cover p-2.5 sm:p-5"
          style={{ backgroundImage: `url(${quilt.src})` }}
        >
          <DropTarget
            id="rail"
            accepts={["worn"]}
            className="mx-auto w-full max-w-lg rounded-[22px]"
          >
            <HangerRail
              label="Coats and jackets"
              noneLabel="No coat"
              rod="brass"
              value={coat}
              onChange={setCoat}
              head={
                <>
                  <span className="font-extrabold text-base">
                    {on?.name ?? "No coat"}
                  </span>
                  <button
                    type="button"
                    className="flex h-11 items-center font-bold text-sm"
                  >
                    <span className="rounded-[11px] bg-white/90 px-3 py-1.5">
                      Change
                    </span>
                  </button>
                </>
              }
            >
              {COATS.map((one) => (
                <HangerItem
                  key={one.id}
                  value={one.id}
                  name={one.name}
                  label={one.whole}
                  letter={one.letter}
                  drag={{ id: one.id, type: "hanger" }}
                >
                  <GarmentPicture
                    shape={one.shape}
                    color={one.color}
                    size={54}
                  />
                </HangerItem>
              ))}
            </HangerRail>
          </DropTarget>
          <HangerRail
            label="Accessories"
            noneLabel="None"
            rod="brass"
            value={extras}
            onChange={setExtras}
            className="mx-auto w-full max-w-lg"
          >
            {EXTRAS.map((one) => (
              <HangerItem key={one.id} value={one.id} name={one.name}>
                <GarmentPicture shape={one.shape} color={one.color} size={50} />
              </HangerItem>
            ))}
          </HangerRail>
        </div>
      </div>
    </DragArea>
  );
}
