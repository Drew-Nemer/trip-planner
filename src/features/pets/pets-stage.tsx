"use client";

import Image from "next/image";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useId,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { NamePlate } from "@/components/kit/day";
import { saved } from "@/components/save-failed";
import {
  SceneAndPanel,
  SHADOW,
  STANDS,
} from "@/features/pictures/scene-and-panel";
import car from "@/features/pictures/standing/car.webp";
import home from "@/features/pictures/standing/house.webp";
import type { PetCare, PetKind } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { PET_CARE, PET_CARE_VALUES } from "./care";
import { isJustAdded } from "./just-added";
import { PetPicture } from "./pet-picture";

export type StandingPet = {
  id: string;
  name: string;
  kind: PetKind;
  care: PetCare;
  /** How many of its things are still to get ready. */
  left: number;
  /** The button that changes the pet itself. */
  edit: ReactNode;
  /** What it needs on this trip. */
  list: ReactNode;
};

/**
 * The pets of a trip where they will be: with a sitter they stand by the
 * house, coming along they wait by the car, and one there is nothing to
 * arrange for is pale. A tap on a pet puts it on the panel, where a change of
 * who looks after it sends it across at once.
 */
export function PetsStage({
  pets,
  house,
  onCare,
}: {
  /** At least one. */
  pets: StandingPet[];
  /** The house, which opens what a sitter should know about it. */
  house: ReactNode;
  onCare: (petId: string, next: PetCare) => Promise<unknown>;
}) {
  const [pickedId, setPickedId] = useState(pets[0].id);
  // One added here goes on the panel by itself. One that someone else adds
  // does not: this person may be in the middle of another pet's list.
  const [known, setKnown] = useState(pets);
  if (known !== pets) {
    setKnown(pets);
    const added = pets.find(
      ({ id }) => isJustAdded(id) && !known.some((pet) => pet.id === id),
    );
    if (added) setPickedId(added.id);
  }
  const [shown, move] = useOptimistic(
    pets,
    (now, next: { id: string; care: PetCare }) =>
      now.map((pet) => (pet.id === next.id ? { ...pet, ...next } : pet)),
  );
  const [, startTransition] = useTransition();
  const panelId = useId();
  const line = useRef<HTMLUListElement>(null);
  // The first one again when the picked pet has just been removed.
  const picked = shown.find((pet) => pet.id === pickedId) ?? shown[0];
  // The list goes with who looks after the pet, so it is not to be used while
  // a change of that is on its way.
  const changing = pets.some(
    ({ id, care }) => id === picked.id && care !== picked.care,
  );

  // It can be past the edge of the screen, or have just crossed to the car.
  // biome-ignore lint/correctness/useExhaustiveDependencies: a new pick, or a move, is what brings it into view
  useEffect(() => {
    line.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [picked.id, picked.care]);

  const standing = (care: PetCare) =>
    shown
      .filter((pet) => pet.care === care)
      .map((pet) => (
        <li key={pet.id} className="shrink-0">
          <button
            type="button"
            className={cn(STANDS, "scroll-mx-4")}
            aria-pressed={pet === picked}
            aria-controls={panelId}
            aria-label={`${pet.name}, ${PET_CARE[pet.care].label.toLowerCase()}${pet.left > 0 ? `, ${pet.left} to go` : ""}`}
            onClick={() => setPickedId(pet.id)}
          >
            <span
              className={cn(
                SHADOW,
                "before:-bottom-1",
                care === "skip" && "opacity-45 grayscale",
              )}
            >
              <PetPicture
                kind={pet.kind}
                className="relative h-24 px-1 lg:h-(--tall) lg:px-3"
              />
            </span>
            <NamePlate
              className={cn(
                "mt-1.5 max-w-32!",
                pet === picked && "bg-primary! text-primary-foreground!",
              )}
            >
              <span className="as-typed">{pet.name}</span>
            </NamePlate>
          </button>
        </li>
      ));
  const along = standing("along");

  return (
    <SceneAndPanel
      scene="countryside"
      low
      stands={
        <ul
          ref={line}
          aria-label="Pets on this trip"
          className="mx-auto flex shrink-0 items-end gap-3 [--tall:clamp(6rem,calc((100vw-42rem)/var(--many)),11rem)] lg:gap-5"
          // On a computer they share the room beside the panel.
          style={
            {
              "--many": shown.length + (along.length > 0 ? 2 : 1),
            } as CSSProperties
          }
        >
          <li className="w-26 shrink-0 lg:w-(--tall)">{house}</li>
          {standing("sitter")}
          {along.length > 0 && (
            <li className="w-28 shrink-0 pb-6.5 lg:w-[calc(var(--tall)*1.08)]">
              <span className={cn(SHADOW, "block before:-bottom-0.5")}>
                <Image src={car} alt="" unoptimized className="relative" />
              </span>
            </li>
          )}
          {along}
          {standing("skip")}
        </ul>
      }
    >
      <section
        // Nothing open or half typed for one pet goes over to another.
        key={picked.id}
        id={panelId}
        aria-label={picked.name}
        className={cn("pt-4", picked.care === "skip" && "pb-5")}
      >
        <div className="flex items-center justify-between gap-3">
          <h2 className="as-typed min-w-0 truncate font-display text-2xl">
            {picked.name}
          </h2>
          {picked.edit}
        </div>
        <fieldset className="mt-2 flex gap-1">
          <legend className="sr-only">{picked.name} on this trip</legend>
          {PET_CARE_VALUES.map((care) => (
            <label
              key={care}
              className="press flex min-h-18 flex-auto cursor-pointer flex-col items-center justify-end gap-0.5 rounded-[1.1875rem] border-[2.5px] border-transparent px-1.5 py-1 text-center text-sm leading-tight font-bold hover:bg-accent has-checked:border-foreground has-checked:bg-card has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring"
            >
              <input
                type="radio"
                name={`${panelId}-care`}
                className="sr-only"
                checked={care === picked.care}
                onChange={() =>
                  startTransition(async () => {
                    move({ id: picked.id, care });
                    await saved(() => onCare(picked.id, care));
                  })
                }
              />
              {care === "skip" ? (
                <PetPicture
                  kind={picked.kind}
                  className="h-10 opacity-45 grayscale"
                />
              ) : (
                <Image
                  src={care === "sitter" ? home : car}
                  alt=""
                  unoptimized
                  className="h-10 w-auto"
                />
              )}
              {PET_CARE[care].label}
            </label>
          ))}
        </fieldset>
        {picked.care !== "skip" && (
          <div
            inert={changing}
            className={cn("transition-opacity", changing && "opacity-40")}
          >
            {picked.list}
          </div>
        )}
      </section>
    </SceneAndPanel>
  );
}
