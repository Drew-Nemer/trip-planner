"use client";

// The pieces drawn for Outfits: names on a shelf, and worn pieces on a curtain.

import { type ReactNode, useState } from "react";
import { Hair } from "@/components/icons";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import type { GarmentShape } from "@/features/outfits/garment-picture/shapes";
import {
  HangerItem,
  HangerRail,
  NamePlate,
  PieceTile,
  Tick,
  ToPack,
} from "../day";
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
        <Tick style={{ top: -8, right: -8 }} />
      </Standing>
      <Standing name="Dinner at Harrison’s">
        <GarmentPicture shape="dress" color="#2b2b30" size={92} />
        <ToPack count={1} style={{ top: -12, right: -14 }} />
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
  shape: GarmentShape;
  color: string;
}[] = [
  { id: "camel", name: "Coat", shape: "coat", color: "#b98a52" },
  { id: "blazer", name: "Blazer", shape: "blazer", color: "#2b2b30" },
  { id: "puffer", name: "Puffer", shape: "puffer", color: "#b3262e" },
  { id: "cardigan", name: "Cardigan", shape: "cardigan", color: "#8d8d94" },
];

/** Worn pieces on the curtain, and the rail under the piece being changed. */
export function DressingRoom() {
  const [coat, setCoat] = useState<string | null>("camel");
  const [packed, setPacked] = useState(false);
  const on = COATS.find((one) => one.id === coat);
  return (
    <div className="grid max-w-3xl grid-cols-1 overflow-hidden rounded-2xl">
      <div
        className="flex flex-wrap justify-center gap-6 bg-[#7a1f4c] bg-repeat-x px-5 pt-6 pb-10"
        style={{
          backgroundImage: `url(${curtain.src})`,
          backgroundSize: "73px auto",
        }}
      >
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
        <PieceTile on="curtain" name={on?.name ?? "No coat"} packed chosen>
          {on && <GarmentPicture shape={on.shape} color={on.color} size={44} />}
        </PieceTile>
      </div>
      <div
        className="bg-cover p-2.5 sm:p-5"
        style={{ backgroundImage: `url(${quilt.src})` }}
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
          className="mx-auto w-full max-w-lg"
        >
          {COATS.map((one) => (
            <HangerItem key={one.id} value={one.id} name={one.name}>
              <GarmentPicture shape={one.shape} color={one.color} size={54} />
            </HangerItem>
          ))}
        </HangerRail>
      </div>
    </div>
  );
}
