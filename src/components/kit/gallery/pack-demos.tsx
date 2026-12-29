"use client";

// Packing's pieces, on the quilt they were drawn for.

import { type ReactNode, useState } from "react";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import type { GarmentShape } from "@/features/outfits/garment-picture/shapes";
import { cn } from "@/lib/utils";
import {
  BagCount,
  LookCard,
  LookRow,
  PackCount,
  PackShelf,
  ShelfThing,
} from "../day";
import { DragArea, DragPiece, DropTarget } from "../motion";
import quilt from "./quilt.jpg";

function Quilt({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn("max-w-3xl rounded-2xl bg-cover p-2.5 sm:p-5", className)}
      style={{ backgroundImage: `url(${quilt.src})` }}
    >
      {children}
    </div>
  );
}

const THINGS: {
  id: string;
  name: string;
  shape: GarmentShape;
  color: string;
  look?: string;
}[] = [
  {
    id: "necklace",
    name: "Necklace",
    shape: "jewellery",
    color: "#c9a13b",
    look: "Dinner",
  },
  { id: "scarf", name: "Red scarf", shape: "scarf", color: "#b3262e" },
  { id: "boots", name: "Snow boots", shape: "boot", color: "#6d5136" },
  { id: "hat", name: "Beanie", shape: "beanie", color: "#4f78ad" },
  { id: "socks", name: "Thick wool socks", shape: "socks", color: "#8d8d94" },
  { id: "swim", name: "Swimsuit", shape: "swimsuit", color: "#1f5f5b" },
];

export function ShelfDemo() {
  const [inBag, setInBag] = useState<string[]>([]);
  const pack = (id: string) => setInBag((now) => [...new Set([...now, id])]);
  const waiting = THINGS.filter((one) => !inBag.includes(one.id));
  return (
    <div className="grid grid-cols-1 gap-6">
      <Quilt>
        <DragArea onDrop={pack} reach={24}>
          <div className="flex flex-col items-center gap-6 lg:flex-row lg:justify-between lg:pl-16">
            <DropTarget id="bag" className="rounded-2xl p-2">
              <BagCount
                packed={9 + inBag.length}
                total={9 + THINGS.length}
                onClick={() => setInBag([])}
              />
            </DropTarget>
            <PackShelf
              className="w-full lg:w-[352px]"
              count={
                <PackCount
                  packed={9 + inBag.length}
                  total={9 + THINGS.length}
                />
              }
            >
              {waiting.length > 0 &&
                waiting.map((one) => (
                  <DragPiece
                    key={one.id}
                    id={one.id}
                    onActivate={() => pack(one.id)}
                    className="cursor-pointer"
                  >
                    <ShelfThing name={one.name} forLook={one.look}>
                      <GarmentPicture
                        shape={one.shape}
                        color={one.color}
                        size={46}
                      />
                    </ShelfThing>
                  </DragPiece>
                ))}
            </PackShelf>
          </div>
        </DragArea>
      </Quilt>
      <Quilt className="grid gap-3 lg:grid-cols-2">
        <PackShelf
          className="w-auto"
          count={<PackCount packed={21} total={40} />}
        />
        <PackShelf
          className="w-auto"
          count={<PackCount packed={4} total={14} where="to go home" />}
        />
      </Quilt>
    </div>
  );
}

const LOOKS: {
  name: string;
  shape: GarmentShape;
  color: string;
  missing?: [GarmentShape, string][];
}[] = [
  { name: "Drive up", shape: "coat", color: "#b98a52" },
  { name: "Ski", shape: "puffer", color: "#b3262e" },
  {
    name: "Dinner",
    shape: "dress",
    color: "#2b2b30",
    missing: [["heel", "#b3262e"]],
  },
  {
    name: "Slow morning",
    shape: "pajamas",
    color: "#8fa3c4",
    missing: [
      ["socks", "#8f8f98"],
      ["scarf", "#b3262e"],
    ],
  },
];

export function LookDemo() {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <Quilt>
      <LookRow>
        {LOOKS.map((look) => (
          <LookCard
            key={look.name}
            name={look.name}
            toPack={look.missing?.length ?? 0}
            missing={look.missing?.map(([shape, color]) => (
              <GarmentPicture
                key={shape}
                shape={shape}
                color={color}
                size={20}
              />
            ))}
            chosen={chosen === look.name}
            onClick={() => setChosen(chosen === look.name ? null : look.name)}
          >
            <GarmentPicture
              shape={look.shape}
              color={look.color}
              size={72}
              className="mt-1"
            />
          </LookCard>
        ))}
      </LookRow>
    </Quilt>
  );
}
