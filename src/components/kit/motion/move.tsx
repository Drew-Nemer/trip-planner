"use client";

import { ArrowDown, ArrowUp, Check, GripVertical, X } from "lucide-react";
import {
  createContext,
  type KeyboardEvent,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from "react";
import { cn } from "@/lib/utils";
import { DragArea, DragPiece, useDropTarget } from "./drag";
import { type Place, placeForSlot, placeOf, stepPlace } from "./logic";
import styles from "./motion.module.css";

export type MoveDay = {
  id: string;
  /** Said aloud and shown to nobody else: "Saturday, January 2". */
  label: string;
  /** In the order they are shown. */
  rows: { id: string; name: string }[];
  /** The day keeps its own order, by time: rows only move to another day. */
  sorted?: boolean;
};

type Board = {
  days: MoveDay[];
  /** The row picked up by a tap or the keyboard, and where it would go. */
  held: { id: string; place: Place } | null;
  pickUp: (id: string) => void;
  step: (direction: -1 | 1) => void;
  drop: () => void;
  putBack: () => void;
};

const BoardContext = createContext<Board | null>(null);

function useBoard(piece: string) {
  const board = use(BoardContext);
  if (!board) throw new Error(`${piece} belongs inside a MoveBoard`);
  return board;
}

/** A drop place is a slot in a day: "2:sat" is before Saturday's third row. */
const slotId = (day: string, slot: number) => `${slot}:${day}`;

/**
 * Days whose rows can be picked up and moved, within a day or to another.
 *
 *   <MoveBoard days={days} onMove={(row, to) => …}>
 *     <MoveList day="sat">
 *       <MoveRow id="ski">…the row…</MoveRow>
 *
 * Every row has a grip. Drag it with a finger or a mouse; the page scrolls
 * along near the edge of the screen. Or tap it, or press Enter on it, for
 * buttons and arrow keys that do the same without dragging.
 *
 * `onMove` says where the row landed; `to.index` counts the day's rows
 * without the row itself. The screen changes its own state (`moveRow` in
 * ./logic does it for lists) and offers Undo with the kit's `toast()`.
 */
export function MoveBoard({
  days,
  onMove,
  children,
  className,
}: {
  days: MoveDay[];
  onMove: (rowId: string, to: Place) => void;
  children: ReactNode;
  className?: string;
}) {
  const [held, setHeld] = useState<Board["held"]>(null);
  const [said, setSaid] = useState("");
  const root = useRef<HTMLDivElement>(null);
  const focusNext = useRef<string | null>(null);

  // A row that changed days is drawn anew, so its grip has lost the focus.
  useEffect(() => {
    const id = focusNext.current;
    if (!id || days.length === 0) return;
    focusNext.current = null;
    root.current
      ?.querySelector<HTMLElement>(`[data-grip="${CSS.escape(id)}"]`)
      ?.focus();
  }, [days]);

  const nameOf = (id: string) =>
    days.flatMap((day) => day.rows).find((row) => row.id === id)?.name ?? "";

  function whereIs(id: string, place: Place) {
    const day = days.find((each) => each.id === place.list);
    if (!day) return "";
    if (day.sorted) return day.label;
    const others = day.rows.filter((row) => row.id !== id).length;
    return `${day.label}, place ${place.index + 1} of ${others + 1}`;
  }

  function land(id: string, to: Place) {
    setSaid(`${nameOf(id)} moved to ${whereIs(id, to)}.`);
    onMove(id, to);
  }

  const board: Board = {
    days,
    held,
    pickUp(id) {
      const place = placeOf(days, id);
      if (!place) return;
      setHeld({ id, place });
      setSaid(
        `${nameOf(id)} picked up. Arrow keys move it, Enter puts it down, Escape puts it back.`,
      );
    },
    step(direction) {
      if (!held) return;
      const sizes = days.map((day) => {
        const here = day.id === held.place.list ? 1 : 0;
        const others = day.rows.filter((row) => row.id !== held.id).length;
        return { id: day.id, size: (day.sorted ? 0 : others) + here };
      });
      const from = days.find((day) => day.id === held.place.list)?.sorted
        ? { ...held.place, index: 0 }
        : held.place;
      const place = stepPlace(sizes, from, direction);
      if (!place) return;
      setHeld({ id: held.id, place });
      setSaid(whereIs(held.id, place));
    },
    drop() {
      if (!held) return;
      const from = placeOf(days, held.id);
      const day = days.find((each) => each.id === held.place.list);
      const isSame =
        from?.list === held.place.list &&
        (day?.sorted || from.index === held.place.index);
      setHeld(null);
      if (isSame) return setSaid(`${nameOf(held.id)} stays where it was.`);
      focusNext.current = held.id;
      land(held.id, held.place);
    },
    putBack() {
      if (!held) return;
      setSaid(`${nameOf(held.id)} is back where it was.`);
      setHeld(null);
    },
  };

  return (
    <BoardContext value={board}>
      <DragArea
        className={className}
        onDrop={(rowId, slot) => {
          const cut = slot.indexOf(":");
          const to = placeForSlot(
            days,
            rowId,
            slot.slice(cut + 1),
            Number(slot.slice(0, cut)),
          );
          if (to) land(rowId, to);
        }}
      >
        <div ref={root} className="contents">
          {children}
        </div>
      </DragArea>
      <output aria-live="assertive" className="sr-only">
        {said}
      </output>
    </BoardContext>
  );
}

/** One day's rows. Put `MoveRow`s in it, or whatever an empty day shows. */
export function MoveList({
  day: dayId,
  children,
  className,
}: {
  day: string;
  children?: ReactNode;
  className?: string;
}) {
  const { days, held } = useBoard("MoveList");
  const day = days.find((each) => each.id === dayId);
  const { ref, armed, over } = useDropTarget(
    slotId(dayId, day?.rows.length ?? 0),
    ["row"],
  );
  return (
    <ul
      ref={ref}
      aria-label={day?.label}
      className={cn(styles.moveList, className)}
      data-armed={armed || held ? "" : undefined}
      data-over={over || (held && held.place.list === dayId) ? "" : undefined}
    >
      {children}
    </ul>
  );
}

/** A row with its grip. The row itself can hold buttons and links as usual. */
export function MoveRow({
  id,
  children,
  className,
}: {
  id: string;
  children: ReactNode;
  className?: string;
}) {
  const board = useBoard("MoveRow");
  const { days, held } = board;
  const whole = useRef<HTMLDivElement>(null);
  const place = placeOf(days, id);
  const day = days.find((each) => each.id === place?.list);
  const row = day?.rows.find((each) => each.id === id);
  const isHeld = held?.id === id;

  // Where the lifted row would go, counted among the rows that stay.
  const staying = day?.rows.filter((each) => each.id !== held?.id) ?? [];
  const mine = staying.findIndex((each) => each.id === id);
  const aim =
    held && !isHeld && !day?.sorted && held.place.list === day?.id
      ? held.place.index
      : null;

  function onKeyDown(event: KeyboardEvent) {
    if (!isHeld) return;
    const keys: Record<string, () => void> = {
      ArrowUp: () => board.step(-1),
      ArrowDown: () => board.step(1),
      Escape: board.putBack,
    };
    const act = keys[event.key];
    if (!act) return;
    event.preventDefault();
    event.stopPropagation();
    act();
  }

  if (!place || !row || !day) return null;
  return (
    <li className={styles.moveCell} onKeyDown={onKeyDown}>
      {!day.sorted && (
        <>
          <Slot
            id={slotId(day.id, place.index)}
            at="top"
            shown={aim === mine}
          />
          <Slot
            id={slotId(day.id, place.index + 1)}
            at="bottom"
            shown={aim === staying.length && mine === staying.length - 1}
          />
        </>
      )}
      <div
        ref={whole}
        className={cn(styles.moveRow, className)}
        data-held={isHeld ? "" : undefined}
      >
        <DragPiece
          id={id}
          type="row"
          axis="none"
          carries={{
            whole,
            face: (
              <div className={cn(styles.moveRow, className)}>
                <span className={styles.moveGrip}>
                  <GripVertical className="size-5" aria-hidden />
                </span>
                <div className={styles.moveBody}>{children}</div>
              </div>
            ),
          }}
          className={styles.moveGrip}
          data-grip={id}
          aria-label={isHeld ? `Put ${row.name} here` : `Move ${row.name}`}
          onActivate={() => (isHeld ? board.drop() : board.pickUp(id))}
        >
          <GripVertical className="size-5" aria-hidden />
        </DragPiece>
        <div className={styles.moveBody}>{children}</div>
        {isHeld && (
          <div className={styles.moveSteps}>
            <Step
              label="Earlier"
              icon={ArrowUp}
              onPress={() => board.step(-1)}
            />
            <Step
              label="Later"
              icon={ArrowDown}
              onPress={() => board.step(1)}
            />
            <Step label="Put it here" icon={Check} onPress={board.drop} />
            <Step label="Put it back" icon={X} onPress={board.putBack} />
          </div>
        )}
      </div>
    </li>
  );
}

/** Half a row's worth of room to aim at, and the line that shows the place. */
function Slot({
  id,
  at,
  shown,
}: {
  id: string;
  at: "top" | "bottom";
  shown: boolean;
}) {
  const { ref, over } = useDropTarget(id, ["row"]);
  return (
    <span
      ref={ref}
      aria-hidden="true"
      className={styles.moveSlot}
      data-at={at}
      data-over={over || shown ? "" : undefined}
    />
  );
}

function Step({
  label,
  icon: Icon,
  onPress,
}: {
  label: string;
  icon: typeof ArrowUp;
  onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      className={styles.moveStep}
      onClick={onPress}
    >
      <Icon className="size-5" aria-hidden />
    </button>
  );
}
