"use client";

import {
  CalendarDays,
  ChevronDown,
  Luggage,
  PersonStanding,
  Search,
} from "lucide-react";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { HangerItem, HangerRail } from "@/components/kit/day";
import { MENU_PANEL } from "@/components/kit/menu-style";
import { DropTarget } from "@/components/kit/motion";
import { glide } from "@/components/kit/motion/flights";
import { Sheet } from "@/components/sheet";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useSecondTap } from "@/features/packing/use-second-tap";
import { cn } from "@/lib/utils";
import { CHOICE_LETTERS } from "../choices";
import { HAIR_STYLES, hairName, stylingFor } from "../croquis/croquis";
import { CroquisFigure } from "../croquis/croquis-figure";
import { PieceEditor } from "../croquis/piece-editor";
import { PiecePicture } from "../croquis/piece-picture";
import { SLOTS, type Slot } from "../garments";
import { ONE_AT_A_TIME } from "../together";
import { comesOff } from "../worn-pieces";
import { AddFirst, openAddItem } from "./add-item";
import { letteredChoice } from "./choice-names";
import { useParts, useRoom } from "./dressing";
import { ForThePlan } from "./first-pieces";
import type { Occasion } from "./for-plan";
import { hairSaid } from "./hair-note";
import { MenuChoice } from "./menu-choice";
import { NONE, shortNames } from "./names";

/** A small button beside the name of a piece. A finger may land beside it. */
export const SMALL =
  "press relative after:absolute after:-inset-x-0.5 after:-inset-y-1.5 inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[11px] bg-white/90 px-[11px] text-[13.5px] font-bold";

/** On a phone a long name takes a second line, beside what can be done. */
const NAME =
  "min-w-0 line-clamp-2 text-base leading-[1.15] font-extrabold max-lg:text-[15px]";

/** Slides the rail along when the piece that is on hangs out of sight. */
function useInView(value: string | undefined) {
  const rail = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!value) return;
    const hanger = rail.current?.querySelector("input:checked")?.parentElement;
    const row = hanger?.parentElement;
    if (!hanger || !row) return;
    const at = hanger.offsetLeft - row.scrollLeft;
    if (at >= 0 && at + hanger.offsetWidth <= row.clientWidth) return;
    row.scrollTo({
      left: hanger.offsetLeft - (row.clientWidth - hanger.offsetWidth) / 2,
      behavior: glide(),
    });
  }, [value]);
  return rail;
}

type RailLooks = {
  rod: "brass" | "wood";
  /**
   * What stands above the rod instead of the piece's name, Change and the
   * closet's menu, where a page has its own.
   */
  head?: ReactNode;
  /** What to say of a part with nothing in it, where a page has no +. */
  empty?: ReactNode;
};

/**
 * The rail under her: what she could wear instead of what was tapped. In a
 * `DragArea`, a piece can be pulled up off it, and one she wears can be let
 * go on it to take it off. Place it with `className`.
 */
export function DressingRail({
  className,
  ...looks
}: RailLooks & { className?: string }) {
  const room = useRoom();
  return (
    <DropTarget
      id="tray"
      accepts={comesOff(room.wearing)}
      className={cn(
        "rounded-[22px]",
        room.locked && "[&_label:not(:has(:checked))]:opacity-45",
        className,
      )}
    >
      {room.occasion && room.closet.length > 0 ? (
        <FirstRail {...looks} occasion={room.occasion} />
      ) : room.atOtherDays ? (
        <OtherDaysRail {...looks} />
      ) : room.atHair ? (
        <HairRail {...looks} />
      ) : room.wearingOnly ? (
        <WearingRail {...looks} />
      ) : (
        <PartRail key={room.slot} {...looks} />
      )}
    </DropTarget>
  );
}

/**
 * One part of the closet: the coats, the shoes. What she had on when it was
 * opened hangs first, and nothing changes places while she tries things.
 */
function PartRail({ rod, head, empty }: RailLooks) {
  const room = useRoom();
  const { slot, chosen, wornHere } = room;
  const [first] = useState(() => wornHere.map((piece) => piece.id));
  const pieces = [
    ...room.pieces.filter((piece) => first.includes(piece.id)),
    ...room.pieces.filter((piece) => !first.includes(piece.id)),
  ];
  const names = shortNames(pieces);
  const rail = useInView(chosen?.id);
  const wornIds = wornHere.map((piece) => piece.id);
  const onTug = room.locked ? room.refuse : undefined;

  const takeOff = (ids: string[]) => ids.length > 0 && room.swap(ids, null);
  const putOn = (id: string) => {
    const piece = pieces.find((each) => each.id === id);
    if (!piece) return;
    room.putOn(piece);
    room.setPicked(id);
  };
  const shared = {
    rod,
    label: SLOTS[slot],
    noneLabel: pieces.length > 0 ? NONE[slot] : undefined,
    head: head ?? (
      <>
        <Chosen none={SLOTS[slot]} />
        <span className="flex-1" />
        <ClosetMenu />
      </>
    ),
    children: (
      <>
        {pieces.map((piece) => {
          const Icon = iconFor(piece.name, SLOT_ICONS[slot]);
          const choice = letteredChoice(room.looks, room.shown, piece.id);
          return (
            <HangerItem
              key={piece.id}
              value={piece.id}
              name={names.get(piece.id) ?? piece.name}
              label={piece.name}
              letter={choice ? CHOICE_LETTERS[choice - 1] : undefined}
              // What is on is picked up from the figure, not from its hanger.
              drag={
                wornIds.includes(piece.id) ? undefined : { id: piece.id, onTug }
              }
            >
              <PiecePicture
                name={piece.name}
                slot={slot}
                changes={piece.look}
                size={56}
                fallback={<Icon className="size-7" />}
              />
            </HangerItem>
          );
        })}
        {pieces.length === 0 && (
          <div className="grid h-[86px] flex-1 place-items-center px-4 text-center text-sm font-semibold">
            {empty ?? <AddFirst slot={slot} />}
          </div>
        )}
      </>
    ),
  };
  return (
    <div ref={rail}>
      {ONE_AT_A_TIME.has(slot) ? (
        <HangerRail
          {...shared}
          value={chosen?.id ?? null}
          onChange={(id) => (id ? putOn(id) : takeOff(wornIds))}
        />
      ) : (
        // Necklaces and earrings go together, so here a tap adds or removes.
        <HangerRail
          {...shared}
          value={wornIds}
          onChange={(ids) => {
            const added = ids.find((id) => !wornIds.includes(id));
            if (added) putOn(added);
            else takeOff(wornIds.filter((id) => !ids.includes(id)));
          }}
        />
      )}
    </div>
  );
}

/** Time to see her in it, and which piece hangs there now. */
const TO_SEE_IT = 800;

/**
 * A look dressed from nothing: what suits the plan hangs first, then all the
 * rest. It stays while piece after piece goes on, so the shoes are as near as
 * the dress was.
 */
function FirstRail({ occasion, ...looks }: RailLooks & { occasion: Occasion }) {
  const room = useRoom();
  // What goes on leaves the rail, and the next piece hangs under the finger.
  const { watch, isAgain, changed } = useSecondTap(TO_SEE_IT);
  return (
    <div {...watch}>
      <ForThePlan occasion={occasion}>
        {({ first, rest, heading }) => {
          const pieces = [...first, ...rest].filter(
            (piece) => !room.on.includes(piece.id),
          );
          const names = shortNames(pieces);
          return (
            <HangerRail
              rod={looks.rod}
              label="What to start with"
              value={null}
              onChange={(id) => {
                const piece = pieces.find((each) => each.id === id);
                if (!piece || isAgain()) return;
                room.start(piece);
                changed();
              }}
              head={
                looks.head ?? (
                  <>
                    {room.chosen ? <Chosen /> : heading}
                    <span className="flex-1" />
                    <ClosetMenu />
                  </>
                )
              }
            >
              {pieces.map((piece) => (
                <Hung
                  key={piece.id}
                  piece={piece}
                  name={names.get(piece.id) ?? piece.name}
                  movable
                />
              ))}
            </HangerRail>
          );
        }}
      </ForThePlan>
    </div>
  );
}

/** What she wears on other days, each under the day it is worn. */
function OtherDaysRail({ rod, head }: RailLooks) {
  const room = useRoom();
  return (
    <HangerRail
      rod={rod}
      label="Worn on other days"
      value={room.on}
      onChange={(ids) => {
        const added = room.otherDays.find(
          ({ id }) => ids.includes(id) && !room.on.includes(id),
        );
        const removed = room.on.filter((id) => !ids.includes(id));
        if (added) {
          room.putOn(added);
          room.setPicked(added.id);
        } else if (removed.length > 0) room.swap(removed, null);
      }}
      head={
        head ?? (
          <>
            <Chosen none="On other days" />
            <span className="flex-1" />
            <ClosetMenu />
          </>
        )
      }
    >
      {room.otherDays.map((piece) => (
        <Hung
          key={piece.id}
          piece={piece}
          name={piece.when.join(", ")}
          label={`${piece.name}, also ${piece.when.join(" and ")}`}
          movable={!room.on.includes(piece.id)}
        />
      ))}
    </HangerRail>
  );
}

/** A piece on a rail that holds more than one part. */
function Hung({
  piece,
  name,
  label = piece.name,
  movable = false,
}: {
  piece: { id: string; name: string; slot: Slot; look?: unknown };
  name: string;
  label?: string;
  movable?: boolean;
}) {
  const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
  return (
    <HangerItem
      value={piece.id}
      name={name}
      label={label}
      drag={movable ? { id: piece.id } : undefined}
    >
      <PiecePicture
        name={piece.name}
        slot={piece.slot}
        changes={piece.look}
        size={56}
        fallback={<Icon className="size-7" />}
      />
    </HangerItem>
  );
}

/** Only what is on her, from every part, to change or take off. */
function WearingRail({ rod, head }: RailLooks) {
  const room = useRoom();
  const { chosen } = room;
  const names = shortNames(room.wearing);
  return (
    <HangerRail
      rod={rod}
      label="What’s on"
      noneLabel={chosen && "Take off"}
      value={chosen?.id ?? null}
      onChange={(id) => {
        if (id) room.pick(id);
        else if (chosen) room.swap([chosen.id], null);
      }}
      head={
        head ?? (
          <>
            <Chosen
              none={room.wearing.length > 0 ? "Tap a piece" : "Nothing on yet"}
            />
            <span className="flex-1" />
            <ClosetMenu />
          </>
        )
      }
    >
      {room.wearing.map((piece) => (
        <Hung
          key={piece.id}
          piece={piece}
          name={names.get(piece.id) ?? piece.name}
        />
      ))}
    </HangerRail>
  );
}

/** Every hairstyle on her own head. The first hanger is how she wears it. */
function HairRail({ rod, head }: RailLooks) {
  const room = useRoom();
  const said = hairSaid(room.note);
  const usual = room.figure?.hair;
  const face = (note: string) => (
    <CroquisFigure
      looks={[]}
      crop="face"
      label=""
      className="size-14"
      skin={room.figure?.skin}
      build={room.figure?.build}
      {...stylingFor(note, usual)}
    />
  );
  const now = stylingFor(room.note, usual).hair;

  return (
    <HangerRail
      rod={rod}
      label="Hair"
      value={said ?? "usual"}
      onChange={(style) =>
        room.setHair(HAIR_STYLES.find((each) => each === style) ?? null)
      }
      head={
        head ?? (
          <>
            <span className={NAME}>{now ? hairName(now.style) : "Hair"}</span>
            <NoteButton />
            <span className="flex-1" />
            <ClosetMenu />
          </>
        )
      }
    >
      <HangerItem value="usual" name="As usual">
        {face("")}
      </HangerItem>
      {HAIR_STYLES.map((style) => (
        <HangerItem key={style} value={style} name={hairName(style)}>
          {face(`${hairName(style)} hair`)}
        </HangerItem>
      ))}
    </HangerRail>
  );
}

/** The styling note, for what tapping can't say: "curl the ends, red lip". */
export function NoteButton() {
  const { note, writeNote } = useRoom();
  return (
    <Sheet title="Styling note" trigger="Note" triggerClassName={SMALL}>
      <form
        action={(data) => writeNote(String(data.get("note") ?? "").trim())}
        onSubmit={(event) => event.currentTarget.closest("dialog")?.close()}
      >
        <textarea
          name="note"
          aria-label="Styling note"
          defaultValue={note}
          rows={3}
          maxLength={500}
          placeholder="Sleek bun, red lip"
          className="w-full resize-none rounded-xl border border-border bg-white p-3 text-base"
        />
        <button type="submit" className="btn btn-primary mt-3 w-full">
          Save
        </button>
      </form>
    </Sheet>
  );
}

/** The piece Change is about: its name, and the sheet that changes it. */
export function Chosen({ none = "" }: { none?: string }) {
  const { chosen: piece, packed, pack, restyle, locked } = useRoom();
  if (!piece) return <span className={NAME}>{none}</span>;
  const isPacked = packed.includes(piece.id);
  if (locked)
    return (
      <>
        <span className={NAME}>{piece.name}</span>
        {!isPacked && (
          <button
            type="button"
            className={SMALL}
            onClick={() => pack([piece.id], true)}
          >
            <Luggage className="size-4" aria-hidden /> Pack it
          </button>
        )}
      </>
    );
  return (
    <>
      <span className={NAME}>{piece.name}</span>
      <Sheet
        title={piece.name}
        trigger="Change"
        triggerLabel={`Change ${piece.name}`}
        triggerClassName={SMALL}
      >
        <PieceEditor
          name={piece.name}
          slot={piece.slot}
          changes={piece.look}
          onChange={(restyled) => restyle(piece.id, restyled)}
        />
      </Sheet>
      {!isPacked && (
        <button
          type="button"
          aria-label={`Pack ${piece.name}`}
          title={`Pack ${piece.name}`}
          className={SMALL}
          onClick={() => pack([piece.id], true)}
        >
          <Luggage className="size-4" aria-hidden />
          <span className="max-lg:hidden">Pack it</span>
        </button>
      )}
    </>
  );
}

/** Which part of the closet hangs here, or only what is on her. */
function ClosetMenu() {
  const room = useRoom();
  const parts = useParts();
  const onlyWorn = room.wearingOnly && !room.atHair;
  const showing = room.atHair
    ? "hair"
    : room.atOtherDays
      ? "other days"
      : onlyWorn
        ? "what’s on"
        : SLOTS[room.slot].toLowerCase();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-closet
        aria-label={`Showing ${showing}. Show something else`}
        className="-mr-1 inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 px-1.5 text-sm font-bold"
      >
        {room.atOtherDays ? "Other days" : onlyWorn ? "What’s on" : "Closet"}
        <ChevronDown className="size-[15px]" aria-hidden />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className={MENU_PANEL}>
        <MenuChoice icon={Search} on={false} onSelect={openAddItem}>
          Add or find a piece
        </MenuChoice>
        <MenuChoice
          icon={PersonStanding}
          on={onlyWorn}
          onSelect={room.showWorn}
        >
          Only what’s on
        </MenuChoice>
        {room.otherDays.length > 0 && (
          <MenuChoice
            icon={CalendarDays}
            count={room.otherDays.length}
            on={room.atOtherDays}
            onSelect={room.showOtherDays}
          >
            Worn on other days
          </MenuChoice>
        )}
        <DropdownMenuSeparator />
        {parts.map(({ slot, count }) => (
          <MenuChoice
            key={slot}
            icon={SLOT_ICONS[slot]}
            count={count}
            on={
              !room.wearingOnly &&
              !room.atHair &&
              !room.atOtherDays &&
              room.slot === slot
            }
            onSelect={() => room.open(slot)}
          >
            {SLOTS[slot]}
          </MenuChoice>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
