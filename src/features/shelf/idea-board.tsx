"use client";

import {
  type ReactNode,
  startTransition,
  useCallback,
  useMemo,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { DragArea } from "@/components/kit/motion";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { sendOnce } from "@/components/send-once";
import { SheetPanel } from "@/components/sheet";
import { undone } from "@/components/undone";
import type { RemovedPlan } from "@/features/itinerary/actions";
import type { Placed } from "./actions";
import { IdeaTray } from "./idea-tray";
import { type Idea, type Piece, spotOf } from "./ideas";
import type { Spot } from "./place";
import { type Pending, PlacingContext } from "./placing";
import { TrayContext, useIdeasAsked } from "./tray";
import { WhereSheet } from "./where-sheet";

/**
 * The days of a trip with a tray of ideas, which the view menu brings up.
 * Anything in it can be dragged onto a day, and a plan can be dragged to another place or
 * back. Tapping an idea asks where it goes, which does all the same.
 */
export function IdeaBoard({
  tripId,
  ideas,
  pieces,
  days,
  onAdd,
  onPlace,
  onPutBack,
  onDelete,
  onRestore,
  children,
}: {
  tripId: string;
  ideas: Idea[];
  /** The plans that can be picked up, by their id. */
  pieces: Record<string, Piece>;
  days: string[];
  onAdd: (input: string, as: string) => Promise<unknown>;
  onPlace: (id: string, spot: Spot) => Promise<Placed>;
  onPutBack: (before: Placed["undo"]) => Promise<unknown>;
  onDelete: (id: string) => Promise<RemovedPlan>;
  onRestore: (removed: RemovedPlan) => Promise<unknown>;
  children: ReactNode;
}) {
  const [asking, setAsking] = useState<string | null>(null);
  const [pending, setPending] = useOptimistic<Pending | null>(null);
  const [gone, setGone] = useOptimistic<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const tray = useRef<HTMLButtonElement>(null);
  const asked = ideas.find(({ id }) => id === asking);
  useIdeasAsked(useCallback(() => setOpen(true), []));

  const place = useCallback(
    (id: string, spot: Spot) => {
      const piece = ideas.find((idea) => idea.id === id) ?? pieces[id];
      if (!piece) return;
      startTransition(async () => {
        setPending({ ...piece, id, spot });
        let done: Placed | undefined;
        const worked = await saved(async () => {
          done = await onPlace(id, spot);
        });
        if (!worked || !done) return;
        const { words, undo } = done;
        toast(words, {
          action: {
            label: "Undo",
            onClick: () => undone(() => onPutBack(undo)),
          },
        });
      });
    },
    [ideas, pieces, onPlace, onPutBack, setPending],
  );

  function remove({ id, title }: Idea) {
    startTransition(async () => {
      setGone(id);
      let removed: RemovedPlan | undefined;
      const worked = await saved(async () => {
        removed = await onDelete(id);
      });
      if (!worked || !removed) return;
      const was = removed;
      toast(`Deleted ${title}`, {
        action: { label: "Undo", onClick: () => saved(() => onRestore(was)) },
      });
    });
  }

  /** The idea is gone from the tray, so the keyboard goes on from there. */
  function close() {
    setAsking(null);
    requestAnimationFrame(() => tray.current?.focus());
  }

  const away = pending?.id ?? gone;
  const waiting = ideas.filter(({ id }) => id !== away);
  const count = waiting.length;
  const line = useMemo(
    () => ({ count, isOpen, toggle: () => setOpen((was) => !was) }),
    [count, isOpen],
  );
  return (
    <PlacingContext value={pending}>
      <DragArea
        onDrop={(id, target) => {
          const spot = spotOf(target);
          if (spot) place(id, spot);
        }}
      >
        <TrayContext value={line}>{children}</TrayContext>
        <IdeaTray
          ideas={waiting}
          isOpen={isOpen}
          onClose={() => {
            setOpen(false);
            // Back to the button whose menu brought it up.
            document
              .querySelector<HTMLElement>('[data-tour="plan-view"] button')
              ?.focus({ preventScroll: true });
          }}
          handle={tray}
          onAdd={(input) =>
            sendOnce(tripId, [{ ideas: input }], ([as]) => onAdd(input, as))
          }
          onAsk={setAsking}
        />
      </DragArea>
      {asked && (
        <SheetPanel title={asked.title} onClose={() => setAsking(null)}>
          <WhereSheet
            idea={asked}
            days={days}
            onPick={(spot) => {
              close();
              place(asked.id, spot);
            }}
            onDelete={() => {
              close();
              remove(asked);
            }}
          />
        </SheetPanel>
      )}
    </PlacingContext>
  );
}
