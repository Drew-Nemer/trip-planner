"use client";

import Image, { type StaticImageData } from "next/image";
import {
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { toast } from "@/components/kit/toast-store";
import { useFormSave } from "@/components/use-form-save";
import {
  Ground,
  SCENE_BUTTON,
  SCENE_PANEL,
} from "@/features/first-look/scene-page";
import { Plate } from "@/features/first-look/stander";
import {
  BAG_KIND_VALUES,
  BAG_KINDS,
  type BagKind,
} from "@/features/packing/bags";
import { PET_KIND_VALUES, PET_KINDS } from "@/features/pets/kinds";
import { BAG_PICTURES, PET_PICTURES } from "@/features/pictures/along";
import type { PetKind } from "@/lib/database.types";
import type { ActionResult } from "@/lib/forms";
import { cn } from "@/lib/utils";
import styles from "./along.module.css";
import { petNameField } from "./usual";

type Thing = {
  /** "bag-suitcase": a kind of bag and a kind of pet are never the same. */
  id: string;
  field: "bag" | "pet";
  kind: string;
  label: string;
  picture: StaticImageData;
  /** Its size beside a suitcase, which is 1. */
  size: number;
};

const SIZES: Partial<Record<BagKind | PetKind, number>> = {
  backpack: 0.86,
  handbag: 0.7,
  toiletry: 0.56,
  cat: 0.88,
  rabbit: 0.7,
  small: 0.6,
  bird: 0.6,
  fish: 0.7,
  reptile: 0.8,
};

/** One file for both places, so nothing vanishes while it steps out. */
const PICTURED = "120px";

/** The bags offered here. "Something else" needs words, so it is in Profile. */
const BAGS: Thing[] = BAG_KIND_VALUES.flatMap((kind) =>
  kind === "other"
    ? []
    : {
        id: `bag-${kind}`,
        field: "bag",
        kind,
        label: BAG_KINDS[kind].label,
        picture: BAG_PICTURES[kind],
        size: SIZES[kind] ?? 1,
      },
);
const PETS: Thing[] = PET_KIND_VALUES.map((kind) => ({
  id: `pet-${kind}`,
  field: "pet",
  kind,
  label: PET_KINDS[kind].label,
  picture: PET_PICTURES[kind],
  size: SIZES[kind] ?? 1,
}));

/**
 * "What usually comes along": a tap makes a thing leave its shelf and stand
 * beside the figure, and a tap on it there puts it back. Nothing has to be
 * tapped. What is saved already stands there too, and stays.
 */
export function AlongStep({
  bags,
  pets,
  onKeep,
  children,
}: {
  /** What is saved already. */
  bags: BagKind[];
  pets: { kind: PetKind; name: string }[];
  onKeep: (formData: FormData) => Promise<ActionResult>;
  /** The figure, already drawn. */
  children: ReactNode;
}) {
  const { pending, error, onSubmit } = useFormSave(onKeep);
  const [picked, setPicked] = useState<string[]>([]);
  // Where each thing was when it was tapped, for it to travel from.
  const from = useRef(new Map<string, DOMRect>());
  const form = useRef<HTMLFormElement>(null);

  const isKept = ({ field, kind }: Thing) =>
    field === "bag"
      ? bags.some((bag) => bag === kind)
      : pets.some((pet) => pet.kind === kind);
  const out = (things: Thing[]) => [
    ...things.filter(isKept),
    ...picked.flatMap((id) => things.find((thing) => thing.id === id) ?? []),
  ];

  function move(event: MouseEvent<HTMLButtonElement>, thing: Thing) {
    from.current.set(thing.id, event.currentTarget.getBoundingClientRect());
    setPicked((was) =>
      was.includes(thing.id)
        ? was.filter((id) => id !== thing.id)
        : [...was, thing.id],
    );
    // Moved with the keyboard, it takes the focus along to its new place.
    if (event.detail === 0) {
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLElement>(`[data-thing="${thing.id}"]`)
          ?.focus(),
      );
    }
  }

  const travel = (id: string) => (node: HTMLElement | null) => {
    const start = from.current.get(id);
    if (!node || !start) return;
    from.current.delete(id);
    const end = node.getBoundingClientRect();
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    node.animate(
      [
        {
          transform: `translate(${start.x + start.width / 2 - end.x - end.width / 2}px, ${start.bottom - end.bottom}px) scale(${start.width / Math.max(end.width, 1)})`,
        },
        { transform: "none" },
      ],
      { duration: 380, easing: "cubic-bezier(0.3, 1.3, 0.5, 1)" },
    );
  };

  const beside = (things: Thing[], side: "left" | "right") => {
    const standing = out(things);
    return (
      <ul
        className={styles.beside}
        data-side={side}
        data-many={standing.length > 1 ? "" : undefined}
      >
        {standing.map((thing) => (
          <li key={thing.id}>
            <Beside
              thing={thing}
              keptAs={
                isKept(thing)
                  ? (pets.find(({ kind }) => kind === thing.kind)?.name ??
                    thing.label)
                  : null
              }
              onArrive={travel(thing.id)}
              onPutBack={(event) => move(event, thing)}
            />
          </li>
        ))}
      </ul>
    );
  };

  const shelf = (label: string, things: Thing[]) => (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for fields, and these are things to tap
    <div role="group" aria-label={label} className={styles.shelf}>
      {things
        .filter((thing) => !isKept(thing) && !picked.includes(thing.id))
        .map((thing) => (
          <OnShelf
            key={thing.id}
            thing={thing}
            onArrive={travel(thing.id)}
            onTake={(event) => move(event, thing)}
          />
        ))}
    </div>
  );

  return (
    <form ref={form} onSubmit={onSubmit} className="flex flex-1 flex-col">
      <fieldset disabled={pending} className="contents">
        <Ground className={styles.ground}>
          {children}
          {beside(PETS, "left")}
          {beside(BAGS, "right")}
        </Ground>
        <div className={cn(SCENE_PANEL, styles.shelves)}>
          {shelf("Bags", BAGS)}
          {shelf("Pets", PETS)}
          {error && (
            <p role="alert" className="mb-3 px-1 text-sm text-clay">
              {error}
            </p>
          )}
          <button type="submit" className={SCENE_BUTTON}>
            {pending ? "Saving…" : "Next"}
          </button>
        </div>
      </fieldset>
    </form>
  );
}

type Moves = {
  thing: Thing;
  onArrive: (node: HTMLElement | null) => void;
};

/** Runs once as the thing appears, before it is painted in its new place. */
function useArrival(onArrive: Moves["onArrive"]) {
  const node = useRef<HTMLButtonElement>(null);
  const arrive = useRef(onArrive);
  useLayoutEffect(() => arrive.current(node.current), []);
  return node;
}

function OnShelf({
  thing,
  onArrive,
  onTake,
}: Moves & { onTake: (event: MouseEvent<HTMLButtonElement>) => void }) {
  const node = useArrival(onArrive);
  return (
    <button
      ref={node}
      type="button"
      data-thing={thing.id}
      className={styles.onShelf}
      onClick={onTake}
    >
      <Image src={thing.picture} alt="" draggable={false} sizes={PICTURED} />
      {thing.label}
    </button>
  );
}

function Beside({
  thing,
  keptAs,
  onArrive,
  onPutBack,
}: Moves & {
  /** Its name, once it is saved. */
  keptAs: string | null;
  onPutBack: (event: MouseEvent<HTMLButtonElement>) => void;
}) {
  const node = useArrival(onArrive);
  const pet = thing.field === "pet";
  return (
    <>
      <button
        ref={node}
        type="button"
        data-thing={thing.id}
        className={styles.thing}
        style={{ "--share": thing.size } as CSSProperties}
        aria-label={
          keptAs === null
            ? `Put the ${thing.label.toLowerCase()} back`
            : `${keptAs}, saved`
        }
        onClick={
          keptAs === null
            ? onPutBack
            : () => toast(`${keptAs} is saved. Change it any time in Profile.`)
        }
      >
        <Image
          src={thing.picture}
          alt=""
          draggable={false}
          loading="eager"
          sizes={PICTURED}
        />
      </button>
      {keptAs === null && (
        <input type="hidden" name={thing.field} value={thing.kind} />
      )}
      {pet &&
        (keptAs === null ? (
          <input
            name={petNameField(thing.kind as PetKind)}
            className={styles.petName}
            aria-label={`${thing.label}’s name, optional`}
            placeholder="Name"
            maxLength={40}
            autoComplete="off"
            enterKeyHint="done"
            onKeyDown={(event) => {
              // Enter ends the name here. It does not leave the page.
              if (event.key !== "Enter") return;
              event.preventDefault();
              event.currentTarget.blur();
            }}
          />
        ) : (
          <Plate className={styles.petPlate}>
            <span className="as-typed line-clamp-2">{keptAs}</span>
          </Plate>
        ))}
    </>
  );
}
