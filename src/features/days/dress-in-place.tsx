"use client";

import { Check, Undo2 } from "lucide-react";
import Link from "next/link";
import {
  type ComponentProps,
  type PointerEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { closeOnBack } from "@/components/back-closes";
import { DragArea, DropTarget } from "@/components/kit/motion";
import { useReducedMotion } from "@/components/kit/motion/use-reduced-motion";
import { type Look, wornPiece } from "@/features/board/stops";
import { TITLE_BAR } from "@/features/navigation/title-bar-style";
import { shownChoice } from "@/features/outfits/choices";
import { SLOT_VALUES, SLOTS } from "@/features/outfits/garments";
import { ChoiceStack, KeepBoth } from "@/features/outfits/room/choice-stack";
import { Dressing, useRoom } from "@/features/outfits/room/dressing";
import { dressingFor } from "@/features/outfits/room/dressing-for";
import { DressingRail } from "@/features/outfits/room/dressing-rail";
import { Her } from "@/features/outfits/room/her";
import { useKeyboard } from "@/features/outfits/room/keyboard";
import { LockedBar, LookLock } from "@/features/outfits/room/look-lock";
import { WornTiles } from "@/features/outfits/room/worn-tiles";
import { Hand } from "@/features/outfits/worn-pieces";
import { cn } from "@/lib/utils";
import styles from "./dress-in-place.module.css";

/** How long she takes to come forward, in milliseconds. */
const MOVES = 250;
const EASE = "cubic-bezier(0.3, 0.9, 0.4, 1)";
/** The rail closes when it is pulled down this far, or flicked. */
const FAR = 48;
const FLICK = 0.45;

/** What she had on when she stepped back, before the page has heard of it. */
export type Worn = Pick<Look, "pieces" | "styling">;

type Around = {
  /** The page's own figure of this day, and the stretch of path under it. */
  stands: RefObject<HTMLElement | null>;
  day: number;
  /** She begins to step back: what made way for her may return. */
  onLeave: () => void;
  onLeft: (worn: Worn) => void;
};

/**
 * Dressing her where she stands on the day's path: she comes a step closer,
 * what she wears hangs beside her and the closet's rail comes up under her.
 * The rail, the tiles and what they do are the dressing room's own.
 */
export function DressInPlace({
  outfitsHref,
  stands,
  day,
  onLeave,
  onLeft,
  ...look
}: Around &
  Parameters<typeof dressingFor>[0] & {
    /** The look among all the others, for what can't be done here. */
    outfitsHref: string;
  }) {
  return (
    <Dressing {...dressingFor(look)}>
      <OnThePath
        name={look.outfit.name ?? "Outfit"}
        counts={shownChoice(look.outfit) - 1}
        outfitsHref={outfitsHref}
        stands={stands}
        day={day}
        onLeave={onLeave}
        onLeft={onLeft}
      />
    </Dressing>
  );
}

function OnThePath({
  name,
  counts,
  outfitsHref,
  stands,
  day,
  onLeave,
  onLeft,
}: Around & {
  name: string;
  /** Which of its choices the day shows: the one picked, else A. */
  counts: number;
  outfitsHref: string;
}) {
  const room = useRoom();
  const calm = useReducedMotion();
  const [isLeaving, setIsLeaving] = useState(false);
  const area = useRef<HTMLDivElement>(null);
  const she = useRef<HTMLDivElement>(null);
  const keyboard = useKeyboard(room.undo ? room.undo.run : undefined);

  const leave = () => {
    if (isLeaving) return;
    setIsLeaving(true);
    onLeave();
  };

  // From where the page had her to where she is dressed, and back.
  useLayoutEffect(() => {
    if (calm) return;
    const moves = steps(stands.current, day, she.current).map(
      ([element, from]) =>
        element.animate(
          { transform: isLeaving ? ["none", from] : [from, "none"] },
          { duration: MOVES, easing: EASE, fill: "both" },
        ),
    );
    return () => {
      for (const move of moves) move.cancel();
    };
  }, [calm, stands, day, isLeaving]);

  // Looked at last may be B, but the day shows the choice that counts.
  const left = useEffectEvent(() => {
    const worn = room.looks[counts] ?? room.on;
    onLeft({
      pieces: room.closet.filter(({ id }) => worn.includes(id)).map(wornPiece),
      styling: room.note || null,
    });
  });
  useEffect(() => {
    if (!isLeaving) return;
    const timer = setTimeout(left, calm ? 0 : MOVES);
    return () => clearTimeout(timer);
  }, [isLeaving, calm]);

  useEffect(() => area.current?.focus({ preventScroll: true }), []);

  const close = useEffectEvent(leave);
  useEffect(() => closeOnBack(() => close()), []);
  useEffect(() => {
    const press = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented) return;
      if (document.querySelector("dialog[open], [role=menu]")) return;
      close();
    };
    window.addEventListener("keydown", press);
    return () => window.removeEventListener("keydown", press);
  }, []);

  return (
    <div
      ref={area}
      role="dialog"
      aria-label={`Dress for ${name}`}
      tabIndex={-1}
      inert={isLeaving}
      className={styles.dressing}
      data-leaving={isLeaving ? "" : undefined}
    >
      <DragArea onDrop={room.drop} {...keyboard} className={styles.area}>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Back to the day"
          className={styles.scenery}
          onClick={leave}
        />
        <DropTarget id="stage" className={cn(styles.stage, "after:hidden!")}>
          <div ref={she} className={styles.stand}>
            <div
              {...room.standProps}
              data-bare={room.bare ? "" : undefined}
              className={styles.her}
            >
              <Her name={name} />
            </div>
          </div>
        </DropTarget>
        <WornTiles on="scenery" className={styles.tiles} />
        <div className={styles.choices}>
          <ChoiceStack />
        </div>
        <KeepBoth className={styles.keepBoth} />
        {room.locked && <LookLock className={styles.lock} />}
        <header className={cn(TITLE_BAR, styles.strip)}>
          <div className="min-w-0 max-md:flex-1 md:max-w-36">
            <h2 className="as-typed truncate font-display text-2xl leading-7 italic">
              {name}
            </h2>
            <p className="truncate text-xs leading-4 font-medium text-muted-foreground md:hidden">
              {room.locked ? (
                "Tap the lock to change it"
              ) : (
                <>
                  <span className="max-[374px]:hidden">
                    Tap a piece, then slide the rail
                  </span>
                  <span className="min-[375px]:hidden">Tap to swap</span>
                </>
              )}
            </p>
          </div>
          <div className="ml-auto flex shrink-0 items-center gap-1.5">
            <button
              type="button"
              aria-label={room.undo ? room.undo.label : "Undo"}
              title={room.undo ? room.undo.label : undefined}
              disabled={!room.undo}
              onClick={room.undo ? room.undo.run : undefined}
              className="btn-icon rounded-xl bg-white/85 disabled:text-muted-foreground/60 disabled:opacity-100"
            >
              <Undo2 className="size-5" aria-hidden />
            </button>
            <button
              type="button"
              onClick={leave}
              className="press inline-flex h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-foreground pr-4 pl-3 text-[15px] font-extrabold text-white"
            >
              <Check className="size-[18px]" strokeWidth={3} aria-hidden />
              Done
            </button>
          </div>
        </header>
        {room.locked ? (
          <LockedBar className={styles.lockedBar} />
        ) : (
          <PullDown onDown={leave}>
            {(grip) => (
              <DressingRail
                rod="wood"
                head={<span {...grip} aria-hidden className={styles.grip} />}
                empty={
                  <span>
                    Nothing here yet.{" "}
                    <Link href={outfitsHref} className="underline">
                      Add it in Outfits
                    </Link>
                  </span>
                }
              />
            )}
          </PullDown>
        )}
        <ol aria-label="Wearing" className="sr-only">
          {SLOT_VALUES.flatMap((slot) => {
            const here = room.wearing.filter((piece) => piece.slot === slot);
            return here.length > 0
              ? [
                  <li key={slot}>
                    {SLOTS[slot]}: {here.map((piece) => piece.name).join(", ")}
                  </li>,
                ]
              : [];
          })}
        </ol>
        <Hand worn={room.on} onChange={room.setInHand} />
      </DragArea>
    </div>
  );
}

type Grip = Pick<
  ComponentProps<"span">,
  "onPointerDown" | "onPointerMove" | "onPointerUp" | "onPointerCancel"
>;

/** The rail's place. Pulled down by its grip it follows the finger and goes. */
function PullDown({
  onDown,
  children,
}: {
  onDown: () => void;
  children: (grip: Grip) => ReactNode;
}) {
  const rail = useRef<HTMLDivElement>(null);
  const from = useRef<{ y: number; at: number } | null>(null);
  const pulled = (event: PointerEvent) =>
    from.current ? Math.max(0, event.clientY - from.current.y) : 0;
  const follow = (far: number) =>
    rail.current?.style.setProperty("--pulled", `${far}px`);
  const letGo = (event: PointerEvent) => {
    if (!from.current) return;
    const far = pulled(event);
    const speed = far / Math.max(1, event.timeStamp - from.current.at);
    from.current = null;
    rail.current?.removeAttribute("data-held");
    if (far >= FAR || (far > 12 && speed > FLICK)) onDown();
    else follow(0);
  };
  return (
    <div ref={rail} className={styles.rail}>
      {children({
        onPointerDown: (event) => {
          from.current = { y: event.clientY, at: event.timeStamp };
          event.currentTarget.setPointerCapture(event.pointerId);
          rail.current?.setAttribute("data-held", "");
        },
        onPointerMove: (event) => from.current && follow(pulled(event)),
        onPointerUp: letGo,
        onPointerCancel: () => {
          from.current = null;
          rail.current?.removeAttribute("data-held");
          follow(0);
        },
      })}
    </div>
  );
}

/**
 * What moves while she comes forward, each with how it looked on the page:
 * she herself, from the point between her feet, and the path under her, which
 * makes room for the rail.
 */
function steps(
  stands: HTMLElement | null,
  day: number,
  she: HTMLElement | null,
): [HTMLElement, string][] {
  const there = stands?.querySelector<HTMLElement>(`[data-day="${day}"]`);
  const path =
    stands?.parentElement?.querySelectorAll<HTMLElement>("[data-stretch]")[day];
  const size = (box: HTMLElement) =>
    (box.firstElementChild as HTMLElement).offsetHeight;
  if (!stands || !there || !she || !size(she)) return [];
  const from = there.getBoundingClientRect();
  const to = she.getBoundingClientRect();
  const moves: [HTMLElement, string][] = [
    [
      she,
      `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${size(there) / size(she)})`,
    ],
  ];
  if (path) {
    const drawn = Number(path.style.getPropertyValue("--drawn")) || 1;
    const tall = (stands.offsetHeight * drawn) / path.offsetHeight;
    if (Math.abs(tall - 1) > 0.005) moves.push([path, `scaleY(${tall})`]);
  }
  return moves;
}
