"use client";

// The pieces drawn for Outfits: names on a shelf, and worn pieces on a curtain.

import { Luggage, Undo2 } from "lucide-react";
import { type ReactNode, useState } from "react";
import { Hanger } from "@/components/icons";
import { GarmentPicture } from "@/features/outfits/garment-picture/garment-picture";
import type { GarmentShape } from "@/features/outfits/garment-picture/shapes";
import {
  BagCount,
  ChoiceCard,
  HangerItem,
  HangerRail,
  Missing,
  NamePlate,
  Padlock,
  PieceTile,
} from "../day";
import {
  DragArea,
  DragPiece,
  DropSpot,
  DropTarget,
  flyHome,
  flyIntoBag,
  flyOn,
  flyOutOfBag,
  SlideTile,
  slideAcross,
  useCarried,
  useFlying,
} from "../motion";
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

/** Where a coat lies on the panel that stands in for her, in percent. */
const PLACE = { left: 6, top: 11, width: 88, height: 78 };

/** The place on her where the coat in the hand belongs. */
function CoatSpot() {
  const carried = useCarried();
  const coat = COATS.find((one) => one.id === carried?.id);
  if (!coat || carried?.type !== "hanger") return null;
  return (
    <DropSpot at={PLACE}>
      <GarmentPicture shape={coat.shape} color={coat.color} size={112} />
    </DropSpot>
  );
}

/**
 * What the dressing room is made of: two choices of the look, the piece that
 * is on, worn pieces on the curtain, the bag, the lock, and the rail under
 * them. A coat can be pulled off the rail and dropped above it, or dropped
 * back. The tiles slide right to pack and left to take out.
 */
export function DressingRoom() {
  const [coat, setCoat] = useState<string | null>("camel");
  const [extras, setExtras] = useState<string[]>(["necklace"]);
  const [packed, setPacked] = useState<string[]>([]);
  const [closed, setClosed] = useState(false);
  const [tugs, setTugs] = useState(0);
  const flying = useFlying();
  const on = COATS.find((one) => one.id === coat);
  const refuse = () => setTugs((times) => times + 1);

  function wear(next: string | null) {
    if (closed) return refuse();
    if (next === coat) return;
    if (coat) flyHome(coat);
    if (next) flyOn(next);
    setCoat(next);
  }
  function choose(next: string) {
    if (next === coat) return;
    slideAcross({
      off: coat ? [coat] : [],
      on: [next],
      toward: next === "cardigan" ? 1 : -1,
    });
    setCoat(next);
  }
  function pack(id: string, into: boolean) {
    if (into === packed.includes(id)) return;
    if (into) flyIntoBag(id);
    else flyOutOfBag(id);
    setPacked(into ? [...packed, id] : packed.filter((one) => one !== id));
  }
  const slides = (id: string, takeOff?: () => void) => {
    const isIn = packed.includes(id);
    return {
      right: isIn
        ? undefined
        : {
            label: "Pack",
            icon: Luggage,
            tone: "done" as const,
            onSlide: () => pack(id, true),
          },
      left: isIn
        ? { label: "Take out", icon: Undo2, onSlide: () => pack(id, false) }
        : takeOff && { label: "Take off", icon: Hanger, onSlide: takeOff },
    };
  };

  return (
    <DragArea
      onDrop={(piece, target) => {
        if (target === "figure") wear(piece);
        else if (target === "rail") wear(null);
        else pack(piece, true);
      }}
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
            {COATS.filter((one) => one.letter).map((one) => (
              <ChoiceCard
                key={one.id}
                letter={one.letter ?? ""}
                name={one.name}
                toPack={packed.includes(one.id) ? 0 : 1}
                missing={
                  !packed.includes(one.id) && (
                    <GarmentPicture
                      shape={one.shape}
                      color={one.color}
                      size={20}
                    />
                  )
                }
                chosen={coat === one.id}
                onClick={() => choose(one.id)}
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
            near={24}
            className="relative grid h-36 w-32 place-items-center rounded-3xl bg-white/85 sm:w-44"
          >
            <div className="relative size-32">
              {on && (
                <div
                  data-worn={on.id}
                  className="absolute"
                  style={{
                    left: `${PLACE.left}%`,
                    top: `${PLACE.top}%`,
                    width: `${PLACE.width}%`,
                    height: `${PLACE.height}%`,
                    opacity: flying.has(on.id) ? 0 : 1,
                  }}
                >
                  <DragPiece
                    id={on.id}
                    type="worn"
                    axis="none"
                    hangs
                    onTug={closed ? refuse : undefined}
                    aria-label={`Take off the ${on.whole}`}
                    onActivate={() => wear(null)}
                    className="size-full [&_svg]:size-full"
                  >
                    <GarmentPicture
                      shape={on.shape}
                      color={on.color}
                      size={112}
                    />
                  </DragPiece>
                </div>
              )}
              <CoatSpot />
            </div>
          </DropTarget>
          <div className="grid gap-9 pb-5">
            {on && (
              <SlideTile {...slides(on.id, () => wear(null))}>
                <span data-tile={on.id}>
                  <PieceTile
                    on="curtain"
                    name={on.whole}
                    packed={packed.includes(on.id)}
                    onClick={() => pack(on.id, !packed.includes(on.id))}
                  >
                    <GarmentPicture
                      shape={on.shape}
                      color={on.color}
                      size={42}
                    />
                  </PieceTile>
                </span>
              </SlideTile>
            )}
            <SlideTile {...slides("necklace")}>
              <span data-tile="necklace">
                <PieceTile
                  on="curtain"
                  name="Pearl necklace"
                  packed={packed.includes("necklace")}
                  onClick={() => pack("necklace", !packed.includes("necklace"))}
                >
                  <GarmentPicture shape="jewellery" color="#c9a13b" size={42} />
                </PieceTile>
              </span>
            </SlideTile>
          </div>
        </div>
        <div
          className="grid grid-cols-1 gap-3 bg-cover p-2.5 sm:p-5"
          style={{ backgroundImage: `url(${quilt.src})` }}
        >
          <div className="mx-auto flex w-full max-w-lg items-end justify-around py-2">
            <DropTarget id="bag" takes="in" near={16}>
              <BagCount
                bag="tote"
                packed={packed.length}
                total={COATS.length + 1}
              />
            </DropTarget>
            <button
              type="button"
              aria-pressed={closed}
              aria-label="Lock this look"
              className="press grid size-20 cursor-pointer place-items-center"
              onClick={() => setClosed(!closed)}
            >
              <Padlock closed={closed} tugs={tugs} />
            </button>
          </div>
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
              onChange={wear}
              head={
                <span className="font-extrabold text-base">
                  {on?.name ?? "No coat"}
                </span>
              }
            >
              {COATS.map((one) => (
                <HangerItem
                  key={one.id}
                  value={one.id}
                  name={one.name}
                  label={one.whole}
                  letter={one.letter}
                  drag={{
                    id: one.id,
                    type: one.id === coat ? "worn" : "hanger",
                    onTug: closed ? refuse : undefined,
                  }}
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
