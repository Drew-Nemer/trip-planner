"use client";

import {
  type PointerEvent,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import { isConnected } from "@/components/connection";
import {
  flyHome,
  flyIntoBag,
  flyOn,
  flyOutOfBag,
  slideAcross,
} from "@/components/kit/motion";
import { toast } from "@/components/kit/toast-store";
import { saved, withSignal } from "@/components/save-failed";
import { isToPack } from "@/features/packing/leg";
import type { Bag, PackingItem } from "@/lib/database.types";
import {
  type Choices,
  keepBoth,
  makeFirst,
  removeChoice,
  shownChoice,
  swapIn,
  wornInEach,
} from "./choices";
import type { Restyled } from "./croquis/restyle";
import { renamedPiece, SLOT_VALUES, type Slot, slotFor } from "./garments";
import {
  lastStep,
  lastSwap,
  type Reversal,
  remember,
  type Step,
  undoLabel,
} from "./history";
import { bagForLook, goesInto, type InBag, whereIs } from "./look-bag";
import { allPacked, isLocked } from "./looks";
import { flip, letGo, slotAt, type Zone } from "./rack";
import { restyleSaid } from "./restyle-said";
import { typedPieces } from "./sets";
import { takenOffBy, takesPlaceOf } from "./together";
import { newPiece, packedAs, sameName } from "./typed";
import type { InHand } from "./worn-pieces";

/** What there is to dress with, and how each change is kept. */
export type Wardrobe = {
  /** Everything the wearer is packing, plus what is shared. */
  closet: PackingItem[];
  /** The pieces in this outfit, and which of its choices wear them. */
  look: Choices;
  /** She closed the lock on it. With everything packed it is locked anyway. */
  locked: boolean;
  /** The bags that come on this trip, and who wears this look. */
  bags: Bag[];
  wearerId: string | null;
  /** These come off one choice and those go on it, together. */
  onSwap: (off: string[], on: string[], choice: number) => Promise<unknown>;
  /**
   * Adds typed pieces to one choice, in place of what is `off`; the slot is
   * where they were typed. `made` are those she wears already, with the ids
   * they got here. Says which are new on the packing list.
   */
  onAdd: (
    text: string,
    typedUnder: Slot,
    choice: number,
    and: { off: string[]; made: { name: string; id: string }[] },
  ) => Promise<string[]>;
  /** Takes pieces that were typed by mistake off the packing list again. */
  onForget: (ids: string[]) => Promise<unknown>;
  /** After a swap: the choice gets back what came off, the swap is the next. */
  onKeepBoth: (choice: number, off: string[], on: string[]) => Promise<unknown>;
  onMakeFirst: (choice: number) => Promise<unknown>;
  onRemoveChoice: (choice: number) => Promise<unknown>;
  /** Puts the choices back as they were. */
  onRestore: (before: Choices) => Promise<unknown>;
  /** Closes or opens the lock. */
  onLock: (locked: boolean) => Promise<unknown>;
  /** Ticks pieces as packed, or unticks them. Kept at once, sent later. */
  onPack: (ids: string[], packed: boolean) => void;
  /** Says which bag pieces are meant for, packed or not. */
  onPutIn: (
    ids: string[],
    to: { bagId: string | null; pocket?: string | null },
    alsoPacked: false,
  ) => Promise<unknown>;
  /** Keeps a changed piece: its new name, and what the name leaves out. */
  onLook: (id: string, restyled: Restyled) => Promise<unknown>;
};

const idsOf = (pieces: { id: string }[]) => pieces.map(({ id }) => id);

/** What a piece says of the bag it is meant for. */
const meantFor = (bag: Bag | null) => ({
  bag_id: bag?.id ?? null,
  bag: bag?.name ?? null,
  pocket: null,
});

/**
 * Everything dressing does, without saying how it looks: what is on, what is
 * in the hand, putting on, taking off, swapping, changing, packing and Undo.
 * A screen lays it out and brings these along for the rest to work:
 *
 * - a `DragArea` with `onDrop={drop}`, `DropTarget`s called "stage" (the
 *   figure), "tray" (which accepts what `comesOff`) and "bag", and
 *   `Hand` last inside it, with `onChange={setInHand}`;
 * - `standProps` on the box round the figure, to tell a flick from a pull;
 * - `data-hanger={id}` round each closet picture, as `HangerItem` has, and
 *   `data-closet` on what opens the closet, for pieces to fly home to;
 * - `data-tile={id}` on a piece's tile and `data-bag` on the bag, for what is
 *   packed to fly in. A tile can be dragged too: `tileKind(id)`.
 */
export function useDressing({
  closet: kept,
  look: keptLook,
  locked: keptLocked,
  bags,
  wearerId,
  onSwap,
  onAdd,
  onForget,
  onKeepBoth,
  onMakeFirst,
  onRemoveChoice,
  onRestore,
  onLock,
  onPack,
  onPutIn,
  onLook,
}: Wardrobe) {
  const [look, change] = useOptimistic(
    keptLook,
    (current, next: (now: Choices) => Choices) => next(current),
  );
  /** The choice on the figure, 1 for A. Everything here happens to that one. */
  const [choice, turnToChoice] = useState(() =>
    shownChoice({ chosen_choice: look.chosen, choice_count: look.count }),
  );
  const shown = Math.min(choice, look.count);
  const looks = wornInEach(look);
  const on = looks[shown - 1];
  const [closet, changeCloset] = useOptimistic(
    kept,
    (current, next: (now: PackingItem[]) => PackingItem[]) => next(current),
  );
  const alter = (change: (piece: PackingItem) => PackingItem) =>
    changeCloset((now) => now.map(change));
  /** New pieces that are still being saved, and whether that worked. */
  const arriving = useRef(new Map<string, Promise<boolean>>());
  // What nobody has to pack any more, on her when they leave included.
  const packed = closet.flatMap((piece) => (isToPack(piece) ? [] : [piece.id]));
  const [, startTransition] = useTransition();

  /** Everything any of its choices has: all of that has to be packed. */
  const inLook = closet.filter((piece) =>
    look.pieces.some((worn) => worn.packing_item_id === piece.id),
  );
  const [bagId, setBagId] = useState<string | null>(null);
  /** The bag that stands beside her. */
  const bag =
    bags.find((each) => each.id === bagId) ??
    bagForLook(inLook, bags, wearerId);
  const [lockedByHand, showLocked] = useOptimistic(keptLocked);
  /**
   * A look that is packed can be opened too, and one she is still dressing is
   * open whatever is packed of it. That only counts for now: it is not saved,
   * and packing the last piece closes the lock again. Null until she does
   * either.
   */
  const [opened, setOpened] = useState<boolean | null>(null);
  const locked =
    opened === null
      ? isLocked({ locked: lockedByHand, pieces: inLook })
      : lockedByHand || (allPacked(inLook) && !opened);
  /** How often a change was tried while it is locked, for the lock to say so. */
  const [refused, setRefused] = useState(0);
  const refuse = () => {
    if (locked) setRefused((times) => times + 1);
    return locked;
  };

  const bySlot = Map.groupBy(closet, slotFor);
  const [slot, setSlot] = useState<Slot>(() => {
    const wornSlots = new Set(
      closet.filter((piece) => on.includes(piece.id)).map(slotFor),
    );
    return (
      (["dress", "top"] as const).find((value) => wornSlots.has(value)) ??
      (["top", "dress"] as const).find((value) => bySlot.has(value)) ??
      SLOT_VALUES.find((value) => bySlot.has(value)) ??
      "top"
    );
  });
  const pieces = bySlot.get(slot) ?? [];
  const wearing = closet
    .filter((piece) => on.includes(piece.id))
    .map((piece) => ({
      id: piece.id,
      name: piece.name,
      slot: slotFor(piece),
      look: piece.look,
    }));
  const [steps, setSteps] = useState<Step[]>([]);
  const undoable = lastStep(steps, closet, look);
  const swapped = lastSwap(steps, closet, look, shown);
  const step = (step: Step) => setSteps((steps) => remember(steps, step));
  /** Whether the tray shows only what is on, and which of it was tapped. */
  const [wearingOnly, setWearingOnly] = useState(false);
  const [picked, setPicked] = useState<string | null>(null);
  const looking = wearing.find((piece) => piece.id === picked);
  const [coatOff, setCoatOff] = useState(false);
  const [adding, setAdding] = useState(false);
  const [inHand, setInHand] = useState<InHand | null>(null);
  /** The garment lifted off the figure, while it is in the hand. */
  const lifted = inHand?.worn ? inHand.id : null;
  const stand = useRef<HTMLDivElement>(null);
  // How the finger moved, to tell a flick from a pull when it lets go.
  const hand = useRef({ x: 0, y: 0, at: 0, dx: 0, dy: 0, ms: 0 });
  const press = (event: PointerEvent) => {
    hand.current = {
      ...hand.current,
      x: event.clientX,
      y: event.clientY,
      at: event.timeStamp,
    };
  };
  const release = (event: PointerEvent) => {
    const { x, y, at } = hand.current;
    hand.current.dx = event.clientX - x;
    hand.current.dy = event.clientY - y;
    hand.current.ms = event.timeStamp - at;
  };

  /** Turns the tray to one part, without leaving the Wearing view. */
  const turnTo = (next: Slot) => {
    setSlot(next);
    setAdding(false);
    // The coat has to be on to see it change.
    if (next === "layer") setCoatOff(false);
  };

  /** Opens the closet at one part. */
  const open = (next: Slot) => {
    setWearingOnly(false);
    turnTo(next);
  };

  const wear = (
    off: string[],
    pieces: string[],
    where = shown,
    made: string[] = [],
    lost?: () => void,
  ) => {
    setOpened(true);
    for (const id of off) if (on.includes(id)) flyHome(id);
    for (const id of pieces) flyOn(id);
    startTransition(async () => {
      change((now) => swapIn(now, where, off, pieces));
      const isSaved = await saved(async () => {
        await onSwap(off, pieces, where);
        if (made.length > 0) await onForget(made);
      });
      if (!isSaved) lost?.();
    });
  };

  const swap = (off: string[], piece: string | null) => {
    if (refuse()) return;
    step({ worn: on, choice: shown });
    if (piece && picked && off.includes(picked)) setPicked(piece);
    wear(off, piece ? [piece] : []);
  };

  /** Flips the rack for one part of the outfit, one piece along. */
  const flipRack = (part: Slot, step: 1 | -1) => {
    turnTo(part);
    const next = flip(bySlot.get(part) ?? [], on, step);
    if (!next.off && !next.on) return;
    swap(next.off ? [next.off.id] : [], next.on?.id ?? null);
  };

  /** What comes off when this piece goes on. */
  const replacedBy = (piece: PackingItem): string[] => {
    if (on.includes(piece.id)) return [];
    const next = { ...piece, slot: slotFor(piece) };
    return wearing
      .filter((other) => takesPlaceOf(next, other))
      .map((other) => other.id);
  };

  /** Puts a piece on, in place of what is on that part already. */
  const putOn = (piece: PackingItem) => {
    if (on.includes(piece.id) || refuse()) return;
    const replaced = replacedBy(piece);
    if (replaced.length > 0) {
      swap(replaced, piece.id);
      return;
    }
    step({ worn: on, choice: shown });
    wear([], [piece.id]);
  };

  /** A tap on a piece in the tray: on, or off if it was on. */
  const tap = (piece: PackingItem) => {
    if (on.includes(piece.id)) swap([piece.id], null);
    else putOn(piece);
  };

  /** Something was let go: on the figure, on the tray or beside them. */
  const drop = (id: string, target: string) => {
    const piece = closet.find((each) => each.id === id);
    if (!piece) return;
    if (target === "bag") {
      pack([id], true, { here: true, flown: true });
      return;
    }
    if (!lifted) {
      if (target === "stage") putOn(piece);
      // Her tile, let go on the closet.
      else if (on.includes(id)) swap([id], null);
      return;
    }
    const part = slotFor(piece);
    const { dx, dy, ms } = hand.current;
    const meant =
      target !== "stage"
        ? "off"
        : letGo({ dx, dy, ms }, stand.current?.clientWidth ?? 160);
    if (meant === "next" || meant === "back") {
      flipRack(part, meant === "next" ? 1 : -1);
    } else if (meant === "off") {
      turnTo(part);
      swap([id], null);
    } else {
      // Back onto her, from where it was let go.
      flyOn(id);
    }
  };

  /** What makes room on her for these pieces. */
  const madeRoomFor = (pieces: PackingItem[]) =>
    takenOffBy(
      pieces.map((piece) => ({ ...piece, slot: slotFor(piece) })),
      wearing,
    )
      .map((worn) => worn.id)
      .filter((id) => !idsOf(pieces).includes(id));

  /** "Make the jeans black": what that changes, or null for a new piece. */
  const restyledBy = (text: string) => {
    const worn = closet.filter((piece) => on.includes(piece.id));
    const it =
      worn.find((piece) => piece.id === picked) ??
      (worn.length === 1 ? worn[0] : undefined);
    return restyleSaid(text, { worn, closet, it });
  };

  /** What is called that on her list already. */
  const listed = (name: string) => packedAs(name, closet, wearerId);

  /**
   * What was typed goes on at once, in place of what was on there: on a slow
   * line the save takes many seconds. If it fails the piece is gone again, and
   * so does this, for the box to give the words back.
   */
  const addTyped = async (text: string) => {
    if (refuse()) return;
    const asked = restyledBy(text);
    if (asked && "why" in asked) {
      toast(asked.why);
      return;
    }
    if (asked) {
      const { restyled, on: goOn } = asked;
      const off = [...new Set([...idsOf(asked.off), ...madeRoomFor(goOn)])];
      const next = goOn.filter(({ id }) => !on.includes(id));
      const isDressed = off.length + next.length > 0;
      const before: Step[] = closet
        .filter((piece) => restyled.some(({ id }) => id === piece.id))
        .map((piece) => ({ piece }));
      if (isDressed) before.push({ worn: on, choice: shown });
      step(before.length > 1 ? { all: before } : before[0]);
      for (const { id, name, look } of restyled) keep(id, { name, look });
      if (next.length > 0) open(slotFor(next[0]));
      if (isDressed) wear(off, idsOf(next));
      return;
    }
    const names = typedPieces(text, closet).filter(
      (name, at, all) => all.findIndex((each) => sameName(each, name)) === at,
    );
    if (names.length === 0) return;
    const pieces = names.map(
      (name) => listed(name) ?? newPiece(name, slot, wearerId),
    );
    const made = pieces.filter((piece) => !closet.includes(piece));
    const ids = idsOf(pieces);
    const off = madeRoomFor(pieces);
    const before: Step = { worn: on, choice: shown, made: idsOf(made) };
    step(before);
    setOpened(true);
    const goes = slotFor(pieces[0]);
    if (goes !== slot) open(goes);

    const saving = new Promise<void>((done, failed) => {
      startTransition(async () => {
        changeCloset((now) => [
          ...now,
          ...made.filter(({ id }) => !now.some((piece) => piece.id === id)),
        ]);
        change((now) => swapIn(now, shown, off, ids));
        try {
          const added = await withSignal(() =>
            onAdd(text, slot, shown, {
              off,
              made: made.map(({ name, id }) => ({ name, id })),
            }),
          );
          setSteps((steps) =>
            steps.map((each) =>
              each === before ? { ...before, made: added } : each,
            ),
          );
          done();
        } catch (error) {
          failed(error);
        }
      });
    });
    const arrived = saving.then(
      () => true,
      () => false,
    );
    for (const { id } of made) arriving.current.set(id, arrived);
    await saving;
  };

  /** A tick is sent by itself, so for a piece still being saved it waits. */
  const tick = (ids: string[], nowPacked: boolean) => {
    const late = ids.filter((id) => arriving.current.has(id));
    const there = ids.filter((id) => !late.includes(id));
    if (there.length > 0) onPack(there, nowPacked);
    for (const id of late) {
      startTransition(async () => {
        alter((piece) =>
          piece.id === id ? { ...piece, packed: nowPacked } : piece,
        );
        if (await arriving.current.get(id)) onPack([id], nowPacked);
      });
    }
  };

  const keep = (id: string, { name, look }: Restyled, lost?: () => void) =>
    startTransition(async () => {
      alter((piece) =>
        piece.id === id ? { ...renamedPiece(piece, name), look } : piece,
      );
      if (!(await saved(() => onLook(id, { name, look })))) lost?.();
    });

  const restyle = (id: string, restyled: Restyled) => {
    if (refuse()) return;
    const piece = closet.find((each) => each.id === id);
    if (piece) step({ piece });
    keep(id, restyled);
  };

  const undo = () => {
    if (!undoable) return;
    const { reversal, rest } = undoable;
    setSteps(rest);
    // Without signal nothing was undone, so the step is there to undo again.
    takeBack(reversal, () => setSteps((now) => (now === rest ? steps : now)));
  };

  const takeBack = (reversal: Reversal, again: () => void) => {
    if ("all" in reversal) {
      for (const each of reversal.all) takeBack(each, again);
    } else if ("lock" in reversal) {
      setOpened(reversal.lock.opened);
      keepLock(reversal.lock.byHand, again);
    } else if ("piece" in reversal) {
      const { id, name, look } = reversal.piece;
      keep(id, { name, look }, again);
    } else if ("bagged" in reversal) {
      putBack(reversal.bagged, again);
    } else if ("look" in reversal) {
      turnToChoice(reversal.shown);
      rearrange(
        () => reversal.look,
        () => onRestore(reversal.look),
        again,
      );
    } else {
      turnToChoice(reversal.choice);
      wear(
        reversal.off.map((piece) => piece.id),
        reversal.on.map((piece) => piece.id),
        reversal.choice,
        reversal.made,
        again,
      );
    }
  };

  const keepLock = (nowLocked: boolean, lost?: () => void) => {
    if (nowLocked === lockedByHand) return;
    startTransition(async () => {
      showLocked(nowLocked);
      if (!(await saved(() => onLock(nowLocked)))) lost?.();
    });
  };

  /** Closes the lock when the look is ready, or opens it to change something. */
  const toggleLock = () => {
    step({ lock: { closed: locked, byHand: lockedByHand, opened } });
    setPicked(null);
    setOpened(locked);
    keepLock(!locked);
  };

  /** What sets the next choice apart slides across; the rest stays put. */
  const across = (next: string[], toward: 1 | -1) =>
    slideAcross({
      off: on.filter((id) => !next.includes(id)),
      on: next.filter((id) => !on.includes(id)),
      toward,
    });

  /** Puts another choice on her. B comes from the right, A from the left. */
  const show = (next: number) => {
    if (next === shown) return;
    across(looks[next - 1], next > shown ? 1 : -1);
    turnToChoice(next);
  };

  /** Adds, moves or takes away a choice. */
  const rearrange = (
    next: (now: Choices) => Choices,
    keepIt: () => Promise<unknown>,
    lost?: () => void,
  ) =>
    startTransition(async () => {
      change(next);
      if (!(await saved(keepIt))) lost?.();
    });

  /** What she wore before the swap stays, and what she wears is the next. */
  const keepBothLooks = () => {
    if (!swapped || refuse()) return;
    const { off, on } = swapped;
    step({ look, shown });
    turnToChoice(look.count + 1);
    rearrange(
      (now) => keepBoth(now, shown, off, on),
      () => onKeepBoth(shown, off, on),
    );
  };

  /** "Make this A." The figure goes on wearing what it wears. */
  const makeA = (which: number) => {
    if (refuse()) return;
    step({ look, shown });
    turnToChoice(which === shown ? 1 : which > shown ? shown + 1 : shown);
    rearrange(
      (now) => makeFirst(now, which),
      () => onMakeFirst(which),
    );
  };

  const removeLook = (which: number) => {
    if (refuse()) return;
    step({ look, shown });
    if (which === shown) across(looks[which === 1 ? 1 : 0], -1);
    turnToChoice(which === shown ? 1 : which < shown ? shown - 1 : shown);
    rearrange(
      (now) => removeChoice(now, which),
      () => onRemoveChoice(which),
    );
  };

  /**
   * Packs pieces, or takes them out. A piece that has a bag of its own goes
   * into that one, unless it is put `here`, into the bag beside her. One that
   * was dropped there has `flown` already. The tick is kept on this phone; only
   * which bag it was needs signal, so without any that is left for later.
   */
  const pack = (
    ids: string[],
    nowPacked: boolean,
    { here = false, flown = false } = {},
  ) => {
    const pieces = closet.filter((piece) => ids.includes(piece.id));
    const moves = pieces.filter(
      (piece) => nowPacked && goesInto(piece, bag, here) !== piece.bag_id,
    );
    const ticks = pieces.filter((piece) => piece.packed !== nowPacked);
    const changed = pieces.filter(
      (piece) => moves.includes(piece) || ticks.includes(piece),
    );
    if (changed.length === 0) return;
    if (!flown) fly(changed, nowPacked);
    step({ bagged: changed.map(whereIs) });
    if (nowPacked) setOpened(false);
    if (ticks.length > 0) tick(idsOf(ticks), nowPacked);
    if (bag && moves.length > 0 && (here || isConnected())) {
      putInto(moves.map((piece) => ({ id: piece.id, ...meantFor(bag) })));
    }
  };

  /** Says of each piece which bag it is meant for. */
  const putInto = (places: Omit<InBag, "packed">[], lost?: () => void) =>
    startTransition(async () => {
      alter((piece) => ({
        ...piece,
        ...places.find(({ id }) => id === piece.id),
      }));
      // Pieces that go to the same place are saved together.
      const together = Map.groupBy(places, ({ bag_id, pocket }) =>
        JSON.stringify([bag_id, pocket]),
      );
      const isSaved = await saved(() =>
        Promise.all(
          [...together.values()].map((some) =>
            onPutIn(
              idsOf(some),
              { bagId: some[0].bag_id, pocket: some[0].pocket },
              false,
            ),
          ),
        ),
      );
      if (!isSaved) lost?.();
    });

  const fly = (pieces: { id: string }[], into: boolean) => {
    if (into) flyIntoBag(idsOf(pieces));
    else for (const { id } of pieces) flyOutOfBag(id);
  };

  /** Undo for packing: each piece goes back to where it was. */
  const putBack = (before: InBag[], lost: () => void) => {
    const now = new Map(closet.map((piece) => [piece.id, piece]));
    const ticks = before.filter(
      (was) => now.get(was.id)?.packed !== was.packed,
    );
    for (const into of [true, false]) {
      const some = ticks.filter((was) => was.packed === into);
      if (some.length === 0) continue;
      fly(some, into);
      tick(idsOf(some), into);
    }
    // Another bag was chosen: the first one stands there again.
    if (ticks.length === 0) setBagId(null);
    const moves = before.filter(
      (was) => now.get(was.id)?.bag_id !== was.bag_id,
    );
    if (moves.length > 0) {
      putInto(
        moves.map(({ packed: _, ...place }) => place),
        lost,
      );
    }
  };

  /** Another bag for this look: what is still to pack is meant for that one. */
  const changeBag = (next: Bag) => {
    const moving = inLook.filter(
      (piece) =>
        !piece.packed &&
        piece.bag_id !== next.id &&
        (!piece.bag_id || piece.bag_id === bag?.id),
    );
    setBagId(next.id);
    if (moving.length === 0) return;
    step({ bagged: moving.map(whereIs) });
    putInto(moving.map(({ id }) => ({ id, ...meantFor(next) })));
  };

  /** Which part a touch on the figure means; a coat that is off is skipped. */
  const partAt = (zone: Zone, gesture: "tap" | "swipe") =>
    slotAt(
      zone,
      slot,
      new Set(
        wearing
          .map((piece) => piece.slot)
          .filter((worn) => !(coatOff && worn === "layer")),
      ),
      new Set(bySlot.keys()),
      gesture,
    );

  /** Which part a round button opens: what is on there, else the first of its parts. */
  const partOf = (slots: Slot[]) =>
    slots.find((value) => wearing.some((piece) => piece.slot === value)) ??
    slots.find((value) => bySlot.has(value)) ??
    slots[0];

  // Held over the figure, a piece fades the one it would take the place of.
  const trying =
    inHand && !inHand.worn && inHand.overStage
      ? closet.find((piece) => piece.id === inHand.id)
      : undefined;
  const fading = trying ? replacedBy(trying) : [];

  const wornHere = wearing.filter((piece) => piece.slot === slot);
  // Parts with something to wear come first; the empty ones follow, dimmed,
  // so there is always a way to start one.
  const tabs = [
    ...SLOT_VALUES.filter((value) => bySlot.has(value)),
    ...SLOT_VALUES.filter((value) => !bySlot.has(value)),
  ];
  const showAdd = !wearingOnly && (adding || pieces.length === 0);

  /** What the figure wears now: all but what is in the hand. */
  const onFigure = wearing
    .filter((piece) => piece.id !== lifted)
    .map((piece) => ({ ...piece, faded: fading.includes(piece.id) }));
  /** What can be taken hold of on the figure. On a locked look it holds fast. */
  const liftable = wearing.filter(
    (piece) => !(coatOff && piece.slot === "layer"),
  );
  /** A tap on a garment the figure wears. */
  const tapWorn = (piece: { id: string; slot: Slot }) => {
    if (wearingOnly) setPicked(piece.id);
    else open(piece.slot);
  };
  /** Between only what is on and the whole closet. */
  const toggleWearing = () => {
    setPicked(null);
    setAdding(false);
    setWearingOnly(!wearingOnly);
  };

  return {
    // What there is, what is worn, and the closet part that is open.
    closet,
    on,
    wearing,
    onFigure,
    liftable,
    bySlot,
    tabs,
    slot,
    pieces,
    wornHere,
    open,
    partAt,
    partOf,
    // Putting on, taking off and swapping.
    tap,
    putOn,
    swap,
    flipRack,
    addTyped,
    restyledBy,
    listed,
    adding,
    setAdding,
    showAdd,
    // Dragging.
    drop,
    lifted,
    setInHand,
    standProps: {
      ref: stand,
      onPointerDownCapture: press,
      onPointerUpCapture: release,
    },
    tapWorn,
    // Only what is on.
    wearingOnly,
    toggleWearing,
    looking,
    setPicked,
    // The coat, on or off the figure without leaving the outfit.
    coatOff,
    setCoatOff,
    // Changing a piece, and going back a step.
    restyle,
    // While it is locked, all there is to undo is what was packed.
    undo: undoable &&
      (!locked || "bagged" in undoable.reversal) && {
        label: undoLabel(undoable.reversal),
        run: undo,
      },
    // Ready: nothing goes on or comes off until the lock is opened.
    locked,
    toggleLock,
    refuse,
    refused,
    // Choices A, B and C: what each wears, and which one is on the figure.
    looks,
    shown,
    show,
    /** There is a swap to keep both sides of. */
    keepBoth: swapped && !locked ? keepBothLooks : undefined,
    makeA,
    removeLook,
    // Packing: all that goes in, what is in, and the bag beside her.
    inLook,
    packed,
    pack,
    bags,
    bag,
    changeBag,
  };
}
