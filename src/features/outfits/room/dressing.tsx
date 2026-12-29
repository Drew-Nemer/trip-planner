"use client";

import {
  createContext,
  type ReactNode,
  use,
  useMemo,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import { withTicks } from "@/features/offline/ticks";
import { useTicks } from "@/features/offline/use-ticks";
import type { Figure } from "@/features/spaces/avatar";
import type { PackingItem } from "@/lib/database.types";
import type { Hair } from "../croquis/croquis";
import { type Slot, slotFor } from "../garments";
import { useDressing, type Wardrobe } from "../use-dressing";
import type { Occasion } from "./for-plan";
import { withHair } from "./hair-note";

function useRoomState({
  spaceKey,
  closet,
  styling,
  onStyling,
  figure,
  occasion,
  elsewhere = {},
  ...wardrobe
}: Omit<Wardrobe, "onPack"> & {
  spaceKey: string;
  styling: string | null;
  onStyling: (text: string) => Promise<unknown>;
  figure?: Figure;
  /** What the look is for. With nothing on yet, the closet begins with it. */
  occasion?: Occasion | null;
  /** When she wears a piece in her other looks: "Sat", first day first. */
  elsewhere?: Record<string, string[]>;
}) {
  const { ticks, tick } = useTicks(spaceKey);
  const dressing = useDressing({
    ...wardrobe,
    closet: withTicks(closet, ticks, "out"),
    onPack: tick,
  });
  const [, startTransition] = useTransition();
  const [note, showNote] = useOptimistic(styling ?? "");
  const [openedHair, setAtHair] = useState(false);
  /** Her bag is seen from close by: on a phone, where the closet's rail is. */
  const [bagOpen, setBagOpen] = useState(false);

  const { wearing, wornHere, slot, looking, wearingOnly, locked } = dressing;
  const bare = dressing.on.length === 0;
  /** She is being dressed from nothing, so all kinds of clothes hang ready. */
  const [fresh, setFresh] = useState(bare);
  /** She looked at one part of the closet by herself. */
  const [lookedElsewhere, setLookedElsewhere] = useState(false);
  if (bare && !fresh) {
    setFresh(true);
    setLookedElsewhere(false);
  }
  /** The closet shows only what she wears on other days. */
  const [openedOtherDays, setAtOtherDays] = useState(false);
  const atOtherDays = openedOtherDays && !locked;
  /** Her hair is being changed, rather than something she puts on. */
  const atHair = openedHair && !locked;
  /** What the first pieces are for, while they are what the closet shows. */
  const firstFor =
    fresh && !lookedElsewhere && !atHair && !wearingOnly && !atOtherDays
      ? occasion
      : undefined;
  /** The piece that Change is about: the one tapped, or what is on there. */
  const chosen = locked
    ? // Then it is one that is still to pack.
      looking && !dressing.packed.includes(looking.id)
      ? looking
      : undefined
    : wearingOnly || atOtherDays || firstFor
      ? looking
      : looking?.slot === slot
        ? looking
        : wornHere.at(-1);

  const writeNote = (text: string) => {
    if (text === note || dressing.refuse()) return;
    startTransition(async () => {
      showNote(text);
      await saved(() => onStyling(text));
    });
  };

  return {
    ...dressing,
    figure,
    bagOpen,
    setBagOpen,
    note,
    writeNote,
    setHair: (style: Hair["style"] | null) => writeNote(withHair(note, style)),
    atHair,
    openHair: () => {
      if (dressing.refuse()) return;
      setBagOpen(false);
      setAtHair(true);
      setAtOtherDays(false);
    },
    atOtherDays,
    /** What she wears on other days, with when, in the trip's order. */
    otherDays: Object.entries(elsewhere).flatMap(([id, when]) => {
      const piece = dressing.closet.find((each) => each.id === id);
      return piece ? [{ ...piece, slot: slotFor(piece), when }] : [];
    }),
    showOtherDays: () => {
      if (dressing.refuse()) return;
      setAtHair(false);
      if (wearingOnly) dressing.toggleWearing();
      dressing.setPicked(null);
      setLookedElsewhere(true);
      setAtOtherDays(true);
    },
    /** Nothing is on her yet. */
    bare,
    occasion: firstFor,
    chosen: atHair ? undefined : chosen,
    /** Turns to one part of the closet, away from her hair. */
    open: (part: Slot) => {
      if (dressing.refuse()) return;
      setBagOpen(false);
      setAtHair(false);
      setAtOtherDays(false);
      setLookedElsewhere(true);
      dressing.setPicked(null);
      dressing.open(part);
    },
    /** Puts on one of the first pieces. The rest stay, for the next one. */
    start: (piece: PackingItem) => {
      if (dressing.refuse()) return;
      dressing.putOn(piece);
      dressing.setPicked(piece.id);
    },
    /**
     * Turns to a piece she wears, to change or swap it. While the look is
     * locked all that is left to do with a piece is to pack it.
     */
    pick: (id: string) => {
      const piece = wearing.find((each) => each.id === id);
      if (!piece || (dressing.packed.includes(id) && dressing.refuse())) return;
      setBagOpen(false);
      if (locked) return dressing.setPicked(id);
      setAtHair(false);
      setAtOtherDays(false);
      setLookedElsewhere(true);
      if (!wearingOnly) dressing.open(piece.slot);
      dressing.setPicked(id);
    },
    /** Leaves the closet for only what she has on. */
    showWorn: () => {
      setAtHair(false);
      setAtOtherDays(false);
      if (!wearingOnly) dressing.toggleWearing();
    },
  };
}

const RoomContext = createContext<ReturnType<typeof useRoomState> | null>(null);

/**
 * Holds the look while it is being dressed, for the room and for the button
 * in the strip above it that adds a piece.
 */
export function Dressing({
  children,
  ...props
}: Parameters<typeof useRoomState>[0] & { children: ReactNode }) {
  return <RoomContext value={useRoomState(props)}>{children}</RoomContext>;
}

export function useRoom() {
  const room = use(RoomContext);
  if (!room) throw new Error("This belongs inside <Dressing>");
  return room;
}

/** The parts of the closet, those with something in them first. */
export function useParts() {
  const { bySlot, tabs } = useRoom();
  return useMemo(
    () => tabs.map((slot) => ({ slot, count: bySlot.get(slot)?.length ?? 0 })),
    [tabs, bySlot],
  );
}
