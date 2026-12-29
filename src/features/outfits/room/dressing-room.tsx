"use client";

import { Undo2 } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { frost } from "@/components/kit/day";
import { DragArea, DropTarget, useFlying } from "@/components/kit/motion";
import { FigureZones } from "../figure-zones";
import { SLOT_VALUES, SLOTS, slotFor } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { Hand, PlaceForIt, WornPieces } from "../worn-pieces";
import { BagRail } from "./bag-panel";
import { ChoiceStack, KeepBoth } from "./choice-stack";
import { Closet, PieceBar } from "./closet";
import { useRoom } from "./dressing";
import { DressingRail } from "./dressing-rail";
import { useKeyboard } from "./keyboard";
import { LookLock, Unlock } from "./look-lock";
import { Nobody } from "./nobody";
import styles from "./room.module.css";
import { Scenery } from "./scenery";
import { SmallBag } from "./small-bag";
import { WornTiles } from "./worn-tiles";

/**
 * What happens in a `Room`: she stands on the podium in front of the window, what
 * she wears hangs as small pictures on the curtain beside her, and the rail
 * below holds what she could wear instead. The bag it all goes into stands at
 * her feet. Tapping always works. Pieces can also be dragged: from the rail
 * onto her, into the bag, and off her to anywhere else.
 */
export function DressingRoom({
  name,
  view,
  weather,
  instead,
  children,
}: {
  /** The look's name. */
  name: string;
  /** What is outside the window: `WindowView`. */
  view?: ReactNode;
  /** What the weather will be, if it is known. */
  weather?: ReactNode;
  /** Another way to be dressed, offered for as long as she has nothing on. */
  instead?: ReactNode;
  /** The strip on top. */
  children?: ReactNode;
}) {
  const room = useRoom();
  const { wearing, bagOpen } = room;
  const wearable = room.closet.map((piece) => ({
    ...piece,
    slot: slotFor(piece),
  }));
  const wide = useWide();
  const keyboard = useKeyboard(room.undo ? room.undo.run : undefined);

  return (
    <DragArea
      onDrop={room.drop}
      {...keyboard}
      className={styles.inside}
      // She makes room for the open bag as she does for the closet.
      data-locked={room.locked && !bagOpen ? "" : undefined}
    >
      <div
        className={styles.stage}
        data-choices={room.looks.length > 1 ? "" : undefined}
      >
        <Scenery view={view} />
        <DropTarget id="stage" className={`${styles.target} after:hidden!`}>
          <div {...room.standProps} className={styles.figure}>
            <Her name={name}>
              <FigureZones
                onTap={(zone) => room.open(room.partAt(zone, "tap"))}
                onSwipe={(zone, step) =>
                  room.flipRack(room.partAt(zone, "swipe"), step)
                }
              />
              <WornPieces
                pieces={room.liftable}
                onTug={room.locked ? room.refuse : undefined}
                onOpen={(piece) => room.pick(piece.id)}
              />
              <PlaceForIt closet={wearable} />
            </Her>
          </div>
        </DropTarget>
        {!room.bare && <WornTiles on="curtain" className={styles.worn} />}
        <SmallBag wide={wide} className={styles.bagPlace} />
        <LookLock className={styles.lockPlace} />
        <div className={styles.besideHer}>
          <ChoiceStack />
          {room.bare && !room.locked && instead}
          {weather}
        </div>
        {wide !== true && (
          <div className={styles.actions}>
            <KeepBoth />
            {room.undo && (
              <button
                type="button"
                aria-label={room.undo.label}
                title={room.undo.label}
                className={`press ${frost("button")} ${styles.action}`}
                onClick={room.undo.run}
              >
                <Undo2 className="size-[19px]" aria-hidden /> Undo
              </button>
            )}
          </div>
        )}
        {wide !== false && (
          <>
            <KeepBoth className={styles.keepBoth} />
            <PieceBar />
          </>
        )}
      </div>
      {children}
      {wide !== true && (
        <>
          <div className={styles.railPlace} inert={room.locked && !bagOpen}>
            {bagOpen ? <BagRail /> : <DressingRail rod="brass" />}
          </div>
          {!bagOpen && <Unlock className={styles.unlock} />}
        </>
      )}
      {wide !== false && <Closet />}
      <ol aria-label="Wearing" className="sr-only">
        {SLOT_VALUES.flatMap((slot) => {
          const here = wearing.filter((piece) => piece.slot === slot);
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
  );
}

/** Her in the look, or her outline while there is none. */
function Her({ name, children }: { name: string; children: ReactNode }) {
  const { bare, onFigure, note, figure } = useRoom();
  /** On their way onto her: she has them on, but they are not there yet. */
  const flying = useFlying();
  if (bare)
    return (
      <div className="relative aspect-[240/560] h-full">
        <Nobody label={`${name}: nothing on yet`} />
        {children}
      </div>
    );
  return (
    <OutfitFigure
      pieces={onFigure.filter((piece) => !flying.has(piece.id))}
      label={`${name} look`}
      styling={note}
      figure={figure}
    >
      {children}
    </OutfitFigure>
  );
}

const WIDE = "(min-width: 64rem)";

function onWide(changed: () => void) {
  const media = window.matchMedia(WIDE);
  media.addEventListener("change", changed);
  return () => media.removeEventListener("change", changed);
}

/**
 * Whether the closet stands beside her, as on a computer, or she has the rail
 * under her. Before the browser has said, both are there and the style sheet
 * shows the right one; after that only that one is.
 */
const useWide = () =>
  useSyncExternalStore<boolean | null>(
    onWide,
    () => window.matchMedia(WIDE).matches,
    () => null,
  );
