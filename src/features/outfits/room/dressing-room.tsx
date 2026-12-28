"use client";

import { Undo2 } from "lucide-react";
import { type ReactNode, useSyncExternalStore } from "react";
import { frost } from "@/components/kit/day";
import { DragArea, DropTarget } from "@/components/kit/motion";
import { FigureZones } from "../figure-zones";
import { SLOT_VALUES, SLOTS } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { Hand, WornPieces } from "../worn-pieces";
import { ChoiceStack, KeepBoth } from "./choice-stack";
import { Closet, PieceBar } from "./closet";
import { useRoom } from "./dressing";
import { DressingRail } from "./dressing-rail";
import { LookLock } from "./look-lock";
import styles from "./room.module.css";
import { Scenery, type View } from "./scenery";
import { WornTiles } from "./worn-tiles";

/**
 * The dressing room: she stands on the podium in front of the window, what
 * she wears hangs as small pictures on the curtain beside her, and the rail
 * below holds what she could wear instead. Tapping always works. Pieces can
 * also be dragged: from the rail onto her, and off her to anywhere else.
 */
export function DressingRoom({
  name,
  view = "mountains",
  weather,
  wardrobe,
  children,
}: {
  /** The look's name. */
  name: string;
  view?: View;
  /** What the weather will be, if it is known. */
  weather?: ReactNode;
  /** The trip's looks, to stand beside her where there is room. */
  wardrobe?: ReactNode;
  /** The strip on top. */
  children?: ReactNode;
}) {
  const room = useRoom();
  const { wearing } = room;
  const wide = useWide();

  return (
    <DragArea onDrop={room.drop} className={styles.room}>
      <div
        className={styles.stage}
        data-choices={room.looks.length > 1 ? "" : undefined}
      >
        <Scenery view={view} />
        <DropTarget id="stage" className={`${styles.target} after:hidden!`}>
          <div {...room.standProps} className={styles.figure}>
            <OutfitFigure
              pieces={room.onFigure}
              label={`${name} look`}
              styling={room.note}
              figure={room.figure}
            >
              <FigureZones
                onTap={(zone) => room.open(room.partAt(zone, "tap"))}
                onSwipe={(zone, step) =>
                  room.flipRack(room.partAt(zone, "swipe"), step)
                }
              />
              <WornPieces
                pieces={room.liftable}
                onOpen={(piece) => room.pick(piece.id)}
              />
            </OutfitFigure>
          </div>
        </DropTarget>
        <WornTiles on="curtain" className={styles.worn} />
        <LookLock className={styles.lockPlace} />
        <div className={styles.besideHer}>
          <ChoiceStack />
          {weather}
        </div>
        {wide !== true && (
          <div className={styles.actions}>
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
            <KeepBoth />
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
        <DressingRail rod="brass" className={styles.railPlace} />
      )}
      {wide !== false && <Closet />}
      {wardrobe && <div className={styles.beside}>{wardrobe}</div>}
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
