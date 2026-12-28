"use client";

import { Undo2 } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useSyncExternalStore,
} from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { frost, PieceTile } from "@/components/kit/day";
import { DragArea, DropTarget } from "@/components/kit/motion";
import { hairName, stylingFor } from "../croquis/croquis";
import { CroquisFigure } from "../croquis/croquis-figure";
import { PiecePicture } from "../croquis/piece-picture";
import { FigureZones } from "../figure-zones";
import { SLOT_VALUES, SLOTS } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { Hand, WornPieces, wornKind } from "../worn-pieces";
import { Closet, PieceBar } from "./closet";
import { ClosetRail } from "./closet-rail";
import { useRoom } from "./dressing";
import { ROOM, VIEWS } from "./pictures";
import styles from "./room.module.css";

const picture = (src: string) => ({ backgroundImage: `url("${src}")` });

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
  children,
}: {
  /** The look's name. */
  name: string;
  view?: keyof typeof VIEWS;
  /** What the weather will be, if it is known. */
  weather?: ReactNode;
  /** The strip on top. */
  children?: ReactNode;
}) {
  const room = useRoom();
  const { wearing } = room;
  const wide = useWide();

  return (
    <DragArea onDrop={room.drop} className={styles.room}>
      <div className={styles.stage}>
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
        <Worn />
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
          </div>
        )}
        {weather}
        {wide !== false && <PieceBar />}
      </div>
      {children}
      {wide !== true && (
        <DropTarget
          id="tray"
          accepts={wearing.map((piece) => wornKind(piece.id))}
          className={`${styles.railPlace} rounded-[22px]`}
        >
          <ClosetRail />
        </DropTarget>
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

/** The wallpaper, the floor, the window and what is outside, the curtains. */
function Scenery({ view }: { view: keyof typeof VIEWS }) {
  const layer = (name: string) => `${styles.layer} ${name}`;
  return (
    <div aria-hidden>
      <div className={layer(styles.wall)} style={picture(ROOM.wall)} />
      <div className={layer(styles.floor)} style={picture(ROOM.floor)} />
      <div className={layer(styles.view)} style={picture(VIEWS[view])} />
      <div className={layer(styles.frame)} style={picture(ROOM.frame)} />
      <div
        className={layer(styles.curtain)}
        data-side="left"
        style={picture(ROOM.curtainLeft)}
      />
      <div
        className={layer(styles.curtain)}
        data-side="right"
        style={picture(ROOM.curtainRight)}
      />
      <div className={layer(styles.podium)} style={picture(ROOM.podium)} />
      <div className={layer(styles.shadow)} />
    </div>
  );
}

/** From head to toe, the way she looks in the mirror. */
const DOWN = [
  "beauty",
  "accessory",
  "layer",
  "dress",
  "top",
  "bottom",
  "under",
  "bag",
  "shoes",
  "extra",
] as const;

/** Her hair and everything she has on, as small pictures on the curtain. */
function Worn() {
  const room = useRoom();
  const styling = stylingFor(room.note, room.figure?.hair);
  const hair = hairName(styling.hair?.style ?? "long");
  const pieces = DOWN.flatMap((slot) =>
    room.wearing.filter((piece) => piece.slot === slot),
  );

  return (
    <section
      aria-label="What she wears"
      className={styles.worn}
      style={{ "--worn": pieces.length + 1 } as CSSProperties}
    >
      <PieceTile
        on="curtain"
        name={`Hair: ${hair}`}
        chosen={room.atHair}
        onClick={room.openHair}
      >
        <CroquisFigure
          looks={[]}
          crop="face"
          label=""
          className="size-[46px]"
          skin={room.figure?.skin}
          build={room.figure?.build}
          {...styling}
        />
      </PieceTile>
      {pieces.map((piece) => {
        const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
        return (
          <PieceTile
            key={piece.id}
            on="curtain"
            name={piece.name}
            packed={room.packed.includes(piece.id)}
            chosen={piece.id === room.chosen?.id}
            onClick={() => room.pick(piece.id)}
          >
            <PiecePicture
              name={piece.name}
              slot={piece.slot}
              changes={piece.look}
              size={46}
              fallback={<Icon className="size-6" />}
            />
          </PieceTile>
        );
      })}
    </section>
  );
}
