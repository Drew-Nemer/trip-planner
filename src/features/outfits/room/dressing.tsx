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
import type { Figure } from "@/features/spaces/avatar";
import type { Hair } from "../croquis/croquis";
import type { Slot } from "../garments";
import { useDressing, type Wardrobe } from "../use-dressing";
import type { Occasion } from "./for-plan";
import { withHair } from "./hair-note";

function useRoomState({
  styling,
  onStyling,
  figure,
  occasion,
  ...wardrobe
}: Wardrobe & {
  styling: string | null;
  onStyling: (text: string) => Promise<unknown>;
  figure?: Figure;
  /** What the look is for. With nothing on yet, the closet begins with it. */
  occasion?: Occasion | null;
}) {
  const dressing = useDressing(wardrobe);
  const [, startTransition] = useTransition();
  const [note, showNote] = useOptimistic(styling ?? "");
  const [openedHair, setAtHair] = useState(false);

  const { wearing, wornHere, slot, looking, wearingOnly, locked } = dressing;
  const bare = dressing.on.length === 0;
  /** Her hair is being changed, rather than something she puts on. */
  const atHair = openedHair && !locked;
  /** With nothing on she looked at one part of the closet by herself. */
  const [lookedElsewhere, setLookedElsewhere] = useState(false);
  if (lookedElsewhere && !bare) setLookedElsewhere(false);
  /** The piece that Change is about: the one tapped, or what is on there. */
  const chosen = locked
    ? // Then it is one that is still to pack.
      looking && !dressing.packed.includes(looking.id)
      ? looking
      : undefined
    : wearingOnly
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
    note,
    writeNote,
    setHair: (style: Hair["style"] | null) => writeNote(withHair(note, style)),
    atHair,
    openHair: () => {
      if (!dressing.refuse()) setAtHair(true);
    },
    /** Nothing is on her yet. */
    bare,
    /** What the first pieces are for, while they are what the closet shows. */
    occasion:
      bare && !lookedElsewhere && !atHair && !wearingOnly
        ? occasion
        : undefined,
    chosen: atHair ? undefined : chosen,
    /** Turns to one part of the closet, away from her hair. */
    open: (part: Slot) => {
      if (dressing.refuse()) return;
      setAtHair(false);
      setLookedElsewhere(true);
      dressing.setPicked(null);
      dressing.open(part);
    },
    /**
     * Turns to a piece she wears, to change or swap it. While the look is
     * locked all that is left to do with a piece is to pack it.
     */
    pick: (id: string) => {
      const piece = wearing.find((each) => each.id === id);
      if (!piece || (dressing.packed.includes(id) && dressing.refuse())) return;
      if (locked) return dressing.setPicked(id);
      setAtHair(false);
      if (!wearingOnly) dressing.open(piece.slot);
      dressing.setPicked(id);
    },
    /** Leaves the closet for only what she has on. */
    showWorn: () => {
      setAtHair(false);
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
