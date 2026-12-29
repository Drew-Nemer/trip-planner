"use client";

import { ChevronDown, Undo2 } from "lucide-react";
import { type CSSProperties, type ReactNode, useRef, useState } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { frost, Letter } from "@/components/kit/day";
import { MENU_PANEL } from "@/components/kit/menu-style";
import { DragPiece, useDropTarget } from "@/components/kit/motion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { CHOICE_LETTERS } from "../choices";
import { HAIR_STYLES, hairName, stylingFor } from "../croquis/croquis";
import { CroquisFigure } from "../croquis/croquis-figure";
import { lookWith } from "../croquis/details";
import { drawPicture } from "../croquis/piece";
import { LookPicture, PiecePicture } from "../croquis/piece-picture";
import { SLOTS, type Slot, slotFor } from "../garments";
import { ONE_AT_A_TIME } from "../together";
import { comesOff } from "../worn-pieces";
import { arrange, STANDS, shelve } from "./arrange";
import { letteredChoice } from "./choice-names";
import { useParts, useRoom } from "./dressing";
import { Chosen, NoteButton, SMALL } from "./dressing-rail";
import { type FirstPieces, ForThePlan } from "./first-pieces";
import { hairSaid } from "./hair-note";
import { Unlock } from "./look-lock";
import { MenuChoice } from "./menu-choice";
import { NONE } from "./names";
import { ROOM } from "./pictures";
import styles from "./room.module.css";

type Piece = { id: string; name: string; slot: Slot; look?: unknown };

/**
 * The closet beside her on a computer: two rods and a shelf, with everything
 * she could wear and isn't. A click puts a piece on, and so does dragging it
 * onto her. The more there is on a rod, the closer it hangs.
 */
export function Closet() {
  const room = useRoom();
  const [kind, setKind] = useState<Slot | null>(null);
  const parts = useParts();
  const onlyWorn = room.wearingOnly && !room.atHair;
  const { ref } = useDropTarget("tray", comesOff(room.wearing));

  const inside: Piece[] = onlyWorn
    ? room.wearing
    : room.closet
        .filter((piece) => !room.on.includes(piece.id))
        .map((piece) => ({ ...piece, slot: slotFor(piece) }));
  const shown = kind ? inside.filter(({ slot }) => slot === kind) : inside;
  const use = (piece: Piece) => {
    if (onlyWorn) return room.pick(piece.id);
    if (room.refuse()) return;
    const item = room.closet.find((each) => each.id === piece.id);
    if (!item) return;
    room.open(piece.slot);
    room.putOn(item);
    room.setPicked(piece.id);
  };

  /** On two rods and a shelf. The first pieces for a plan have a rod to themselves. */
  const rowsOf = (forPlan?: FirstPieces) => {
    if (room.atHair) return hairRows(room);
    const rows = forPlan
      ? [
          forPlan.first,
          forPlan.rest.filter(({ slot }) => !STANDS.has(slot)),
          forPlan.rest.filter(({ slot }) => STANDS.has(slot)),
        ]
      : arrange(shown);
    const hang = (row: Piece[], key: string, part?: "back" | "front") => (
      <Row key={key} stands={key === "shelf" || Boolean(part)} part={part}>
        {row.map((piece) => {
          const choice = letteredChoice(room.looks, room.shown, piece.id);
          return (
            <Garment
              key={piece.id}
              piece={piece}
              letter={choice ? CHOICE_LETTERS[choice - 1] : undefined}
              movable={!onlyWorn}
              onTug={room.locked ? room.refuse : undefined}
              onUse={() => use(piece)}
            />
          );
        })}
      </Row>
    );
    return rows.map((row, at) => {
      if (at < 2) return hang(row, `rod-${at + 1}`);
      const [back, front] = shelve(row);
      return front
        ? [hang(back, "back", "back"), hang(front, "front", "front")]
        : hang(back, "shelf");
    });
  };

  const hung = (forPlan?: FirstPieces) => {
    const rows = rowsOf(forPlan);
    return (
      <section
        ref={ref}
        aria-label="Closet"
        className={styles.closet}
        // Still there to look at, but not to take from.
        data-locked={room.locked ? "" : undefined}
        data-rail
      >
        {ROOM.closet.map((bay, at) => (
          <div
            key={bay}
            className={styles.bay}
            style={{ backgroundImage: `url("${bay}")` }}
          >
            {rows[at]}
          </div>
        ))}
        <div
          aria-hidden
          className={styles.cap}
          style={{ backgroundImage: `url("${ROOM.closetTop}")` }}
        />
        <div className={`${frost("button")} ${styles.closetHead}`}>
          {forPlan ? (
            <span className="min-w-0 flex-1">{forPlan.heading}</span>
          ) : (
            <Pick
              label={onlyWorn ? "What’s on" : room.atHair ? "Hair" : "Closet"}
            >
              <MenuChoice
                on={!onlyWorn && !room.atHair}
                onSelect={() => room.open(room.slot)}
              >
                Closet
              </MenuChoice>
              <MenuChoice on={onlyWorn} onSelect={room.showWorn}>
                Only what’s on
              </MenuChoice>
              <MenuChoice on={room.atHair} onSelect={room.openHair}>
                Hair
              </MenuChoice>
            </Pick>
          )}
          {room.atHair ? (
            <NoteButton />
          ) : (
            <Pick label={kind ? SLOTS[kind] : "All kinds"}>
              <MenuChoice on={!kind} onSelect={() => setKind(null)}>
                All kinds
              </MenuChoice>
              {parts
                .filter(({ count }) => count > 0)
                .map(({ slot, count }) => (
                  <MenuChoice
                    key={slot}
                    icon={SLOT_ICONS[slot]}
                    count={count}
                    on={kind === slot}
                    onSelect={() => setKind(slot)}
                  >
                    {SLOTS[slot]}
                  </MenuChoice>
                ))}
            </Pick>
          )}
        </div>
        {!room.atHair && shown.length === 0 && (
          <p className="absolute inset-x-10 top-[33%] text-center font-semibold">
            {inside.length === 0 && room.closet.length > 0
              ? onlyWorn
                ? "She has nothing on yet."
                : "Everything is on her."
              : "Nothing here yet. The plus at the top puts something on her."}
          </p>
        )}
      </section>
    );
  };
  return room.occasion && room.bare && !kind && inside.length > 0 ? (
    <ForThePlan occasion={room.occasion}>{hung}</ForThePlan>
  ) : (
    hung()
  );
}

function Pick({ label, children }: { label: string; children: ReactNode }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-closet
        className="inline-flex h-11 cursor-pointer items-center gap-1.5 px-2.5 text-[15px] font-bold"
      >
        {label}
        <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4} className={MENU_PANEL}>
        {children}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function Row({
  stands,
  part,
  children,
}: {
  stands: boolean;
  /** Where on a full shelf: on the rail at the back, or in front of it. */
  part?: "back" | "front";
  children: ReactNode;
}) {
  return (
    <div
      className={styles.row}
      data-stand={stands ? "" : undefined}
      data-part={part}
    >
      {children}
    </div>
  );
}

/** A garment as she would wear it, at one scale for the whole closet. */
function Garment({
  piece,
  letter,
  movable,
  onTug,
  onUse,
}: {
  piece: Piece;
  /** The choice of the look it belongs to, when not all have it. */
  letter?: string;
  movable: boolean;
  /** The look is locked: pulled at, it gives a little and this is called. */
  onTug?: () => void;
  onUse: () => void;
}) {
  const look = lookWith(piece.name, piece.slot, piece.look);
  const stands = STANDS.has(piece.slot);
  const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
  const [, , width, height] = look
    ? drawPicture(look).viewBox.split(" ").map(Number)
    : [0, 0, 60, 60];
  const cloth = useRef<HTMLSpanElement>(null);
  const picture =
    look && !stands ? (
      <LookPicture look={look} size={width} className="size-full" />
    ) : (
      <PiecePicture
        name={piece.name}
        slot={piece.slot}
        changes={piece.look}
        size={68}
        className="size-full"
        fallback={<Icon className="size-2/3" />}
      />
    );
  return (
    <DragPiece
      id={piece.id}
      movable={movable}
      axis="none"
      hangs={!stands}
      // The hand takes the piece, and its hanger stays on the rod.
      carries={{ whole: cloth, face: picture }}
      onTug={onTug}
      aria-label={`${movable && !onTug ? "Put on " : ""}${piece.name}${letter ? `, choice ${letter}` : ""}`}
      title={piece.name}
      onActivate={onUse}
      className={styles.garment}
      data-stand={stands ? "" : undefined}
      style={
        {
          "--w": stands ? 68 : width,
          "--h": stands ? 68 : height,
        } as CSSProperties
      }
    >
      {!stands && <HangerDrawing />}
      {letter && (
        <span className={styles.letterAt}>
          <Letter letter={letter} />
        </span>
      )}
      <span ref={cloth} data-hanger={piece.id} className={styles.cloth}>
        {picture}
      </span>
    </DragPiece>
  );
}

function HangerDrawing() {
  return (
    <svg
      viewBox="0 0 60 34"
      className={styles.woodHanger}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path
        d="M30 19V14C30 11 35 11 35 6.5A5 5 0 0 0 25 6"
        stroke="#b98a3e"
        strokeWidth="2.6"
      />
      <path
        d="M4 32C14 27 22 20 30 19C38 20 46 27 56 32"
        stroke="#7c4a2e"
        strokeWidth="4.6"
      />
    </svg>
  );
}

/** Every hairstyle on her own head, on the shelves of the same closet. */
function hairRows(room: ReturnType<typeof useRoom>): ReactNode[] {
  const usual = room.figure?.hair;
  const said = hairSaid(room.note);
  const heads = [null, ...HAIR_STYLES].map((style) => {
    const name = style ? hairName(style) : "As usual";
    return (
      <button
        key={name}
        type="button"
        aria-pressed={said === style}
        className={styles.head}
        onClick={() => room.setHair(style)}
      >
        <CroquisFigure
          looks={[]}
          crop="face"
          label=""
          className="w-full"
          skin={room.figure?.skin}
          build={room.figure?.build}
          {...stylingFor(style ? `${name} hair` : "", usual)}
        />
        {name}
      </button>
    );
  });
  return [heads.slice(0, 8), heads.slice(8, 16), heads.slice(16)].map(
    (row, at) => (
      // biome-ignore lint/suspicious/noArrayIndexKey: always the same three shelves
      <div key={at} className={styles.heads}>
        {row}
      </div>
    ),
  );
}

/**
 * Under her on a computer: the piece she tapped, and what can be done. On a
 * look that is locked, that is unlocking it.
 */
export function PieceBar() {
  const { chosen, atHair, note, figure, undo, swap, locked } = useRoom();
  const hair = stylingFor(note, figure?.hair).hair;
  const undoIt = undo && (
    <button
      type="button"
      aria-label={undo.label}
      title={undo.label}
      className="press inline-flex h-10 shrink-0 cursor-pointer items-center gap-2 rounded-xl px-3 text-[15px] font-bold hover:bg-white/60"
      onClick={undo.run}
    >
      <Undo2 className="size-[18px]" aria-hidden /> Undo
    </button>
  );
  if (locked) return <Unlock className={styles.bar}>{undoIt}</Unlock>;
  if (!chosen && !atHair && !undo) return null;
  return (
    <div className={`${frost("tile")} ${styles.bar}`}>
      {atHair ? (
        <span className="mr-2 truncate text-base font-extrabold">
          {hair ? hairName(hair.style) : "Hair"}
        </span>
      ) : (
        chosen && (
          <>
            <Chosen />
            <button
              type="button"
              className={SMALL}
              onClick={() => swap([chosen.id], null)}
            >
              {ONE_AT_A_TIME.has(chosen.slot) ? NONE[chosen.slot] : "Take off"}
            </button>
          </>
        )
      )}
      {undoIt}
    </div>
  );
}
