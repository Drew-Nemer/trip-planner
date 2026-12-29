"use client";

// The day screen's pieces, standing on the scenery they were drawn for.

import { type ReactNode, useState } from "react";
import { Hair, PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import type { GarmentShape } from "@/features/outfits/garment-picture/shapes";
import { cn } from "@/lib/utils";
import {
  BagCount,
  ChoiceCard,
  DARK_SCENE,
  frost,
  HangerItem,
  HangerRail,
  PieceTile,
  SCENES,
  StopCard,
  Tone,
} from "../day";
import { DragArea, DragPiece, DropTarget } from "../motion";
import { DressingRoom } from "./outfit-demos";
import scenery from "./scenery.jpg";

const NIGHT =
  "linear-gradient(#141b33, #33436b 55%, #8fa3c4 56%, #5d7196 100%)";

/** A piece of the scenery, for something to stand on. */
function Scenery({
  night = false,
  children,
  className,
}: {
  night?: boolean;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl bg-cover bg-center p-5",
        night && DARK_SCENE,
        className,
      )}
      style={{ backgroundImage: night ? NIGHT : `url(${scenery.src})` }}
    >
      {children}
    </div>
  );
}

export function FrostDemo() {
  return (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      {[false, true].map((night) => (
        <Scenery
          key={String(night)}
          night={night}
          className="grid content-between gap-24"
        >
          <p
            className={cn(
              frost("strip"),
              "flex h-14 items-center justify-between rounded-[20px] px-4",
            )}
          >
            <span className="font-semibold">
              {night ? "Night scene" : "Day scene"}
            </span>
            <span className="text-sm font-semibold text-muted-foreground">
              In 5 days
            </span>
          </p>
          <div className={cn(frost("open"), "rounded-[22px] p-4")}>
            <p className="font-semibold">Something opened</p>
            <p className="text-sm text-muted-foreground">
              Thicker, because there are sentences to read.
            </p>
            <p className="mt-1 text-sm font-semibold text-hot">
              Still to pack: gold necklace
            </p>
          </div>
        </Scenery>
      ))}
    </div>
  );
}

export function StopDemo() {
  const [open, setOpen] = useState(false);
  return (
    <Scenery className="max-w-3xl">
      <div className="flex flex-wrap items-end gap-x-7 gap-y-8 py-3">
        <StopCard
          name="Breakfast"
          time="8:00"
          scene={SCENES.breakfast}
          size="far"
        />
        <StopCard name="Ski" time="9:30" scene={SCENES.ski} done />
        <StopCard name="Lunch" time="1:00" scene={SCENES.lunch} maybe />
        <StopCard
          name="Dinner"
          time="7:30"
          scene={SCENES.dinner}
          toPack={2}
          missing={
            <>
              <GarmentPicture shape="heel" color="#b3262e" size={20} />
              <GarmentPicture shape="jewellery" color="#c79a3b" size={20} />
            </>
          }
          size="near"
        />
        <StopCard
          name="Lookout"
          time="4:00"
          photo={scenery.src}
          open={open}
          onClick={() => setOpen(!open)}
        />
        <StopCard
          name="Pottery class"
          icon={PLAN_ICONS.activity}
          tint={PLAN_TINTS.activity}
        />
      </div>
    </Scenery>
  );
}

const COATS: {
  id: string;
  name: string;
  shape: GarmentShape;
  color: string;
}[] = [
  { id: "day-coat", name: "Coat", shape: "coat", color: "#b98a52" },
  { id: "day-blazer", name: "Blazer", shape: "blazer", color: "#2b2b30" },
  { id: "day-puffer", name: "Puffer", shape: "puffer", color: "#b3262e" },
  { id: "day-cardigan", name: "Cardigan", shape: "cardigan", color: "#9a9a9e" },
  { id: "day-jacket", name: "Jacket", shape: "jacket", color: "#4f78ad" },
];

export function PieceDemo() {
  const [coat, setCoat] = useState<string | null>("day-coat");
  const [changing, setChanging] = useState(true);
  const [packed, setPacked] = useState(false);
  const on = COATS.find((one) => one.id === coat);
  return (
    <div className="grid grid-cols-1 gap-6">
      <Scenery className="grid max-w-3xl grid-cols-1 gap-9">
        <div className="flex flex-wrap items-start gap-6">
          <PieceTile name="Sleek bun">
            <Hair className="size-7" />
          </PieceTile>
          <PieceTile
            name="Gold necklace"
            packed={packed}
            onClick={() => setPacked(!packed)}
          >
            <GarmentPicture shape="jewellery" color="#c9a13b" size={44} />
          </PieceTile>
          <PieceTile
            name={on?.name ?? "No coat"}
            packed={on ? true : undefined}
            chosen={changing}
            onClick={() => setChanging(!changing)}
          >
            {on && (
              <GarmentPicture shape={on.shape} color={on.color} size={48} />
            )}
          </PieceTile>
          <PieceTile name="Black slip dress" packed>
            <GarmentPicture shape="dress" color="#2b2b30" size={48} />
          </PieceTile>
        </div>
        {changing && (
          <HangerRail
            label="Coats and layers"
            noneLabel="No coat"
            value={coat}
            onChange={setCoat}
            className="w-full max-w-lg justify-self-center"
          >
            {COATS.map((one) => (
              <HangerItem key={one.id} value={one.id} name={one.name}>
                <GarmentPicture shape={one.shape} color={one.color} size={56} />
              </HangerItem>
            ))}
          </HangerRail>
        )}
      </Scenery>
      <DressingRoom />
    </div>
  );
}

const TONES = [
  { calm: true, says: "More than a week before" },
  { calm: false, says: "The last seven days, and on the trip" },
];

export function ToneDemo() {
  return (
    <div className="grid max-w-3xl gap-4 sm:grid-cols-2">
      {TONES.map(({ calm, says }) => (
        <Scenery key={says} className="grid content-between gap-8">
          <p
            className={cn(
              frost("words"),
              "justify-self-start rounded-2xl px-3 py-1 text-sm font-semibold",
            )}
          >
            {says}
          </p>
          <Tone calm={calm}>
            <div className="flex flex-wrap items-end gap-x-7 gap-y-9 pb-5">
              <StopCard
                name="Ski"
                time="9:30"
                scene={SCENES.ski}
                toPack={3}
                size="near"
              />
              <StopCard
                name="Dinner"
                time="7:30"
                scene={SCENES.dinner}
                toPack={1}
                missing={
                  <GarmentPicture shape="heel" color="#b3262e" size={20} />
                }
                size="near"
              />
              <PieceTile name="Gold necklace" packed={false}>
                <GarmentPicture shape="jewellery" color="#c9a13b" size={44} />
              </PieceTile>
              <ChoiceCard
                chosen={false}
                letter="B"
                name="Black blazer"
                toPack={1}
                missing={
                  <GarmentPicture shape="blazer" color="#2b2b30" size={20} />
                }
              >
                <GarmentPicture shape="blazer" color="#2b2b30" size={56} />
              </ChoiceCard>
            </div>
          </Tone>
        </Scenery>
      ))}
    </div>
  );
}

const LEFT: { id: string; name: string; shape: GarmentShape; color: string }[] =
  [
    { id: "scarf", name: "Red scarf", shape: "scarf", color: "#b3262e" },
    { id: "boots", name: "Snow boots", shape: "boot", color: "#6d5136" },
    { id: "hat", name: "Beanie", shape: "beanie", color: "#4f78ad" },
  ];

export function BagDemo() {
  const [inBag, setInBag] = useState<string[]>([]);
  const pack = (id: string) => setInBag((now) => [...new Set([...now, id])]);
  return (
    <Scenery className="max-w-3xl">
      <DragArea onDrop={pack} reach={24}>
        <div className="flex flex-wrap items-center justify-between gap-6">
          <ul className="flex min-h-24 gap-5">
            {LEFT.filter((one) => !inBag.includes(one.id)).map((one) => (
              <li key={one.id}>
                <DragPiece
                  id={one.id}
                  onActivate={() => pack(one.id)}
                  className="cursor-pointer"
                >
                  <PieceTile name={one.name} packed={false}>
                    <GarmentPicture
                      shape={one.shape}
                      color={one.color}
                      size={48}
                    />
                  </PieceTile>
                </DragPiece>
              </li>
            ))}
          </ul>
          <div className="flex items-end gap-2">
            <BagCount bag="tote" name="Tote" packed={4} total={6} />
            <DropTarget id="bag" className="rounded-2xl p-2">
              <BagCount
                packed={11 + inBag.length}
                total={14}
                onClick={() => setInBag([])}
              />
            </DropTarget>
          </div>
        </div>
      </DragArea>
    </Scenery>
  );
}
