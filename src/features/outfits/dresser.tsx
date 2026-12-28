"use client";

import { Ban, Check, PersonStanding, Plus, Undo2 } from "lucide-react";
import Link from "next/link";
import { useOptimistic, useState, useTransition } from "react";
import { SLOT_ICONS, Suitcase } from "@/components/icons";
import { DragArea, DragPiece, DropTarget } from "@/components/kit/motion";
import { QuickAdd } from "@/components/quick-add";
import { saved } from "@/components/save-failed";
import { TileHook } from "@/components/tile-hook";
import type { Figure } from "@/features/spaces/avatar";
import { lookWith, summaryOf } from "./croquis/details";
import { LookPicture } from "./croquis/piece-picture";
import { FigureZones } from "./figure-zones";
import {
  GARMENT_SUGGESTIONS,
  SLOT_VALUES,
  SLOTS,
  type Slot,
  slotByName,
  slotTyped,
} from "./garments";
import { OutfitFigure, uncoloredPiece } from "./outfit-figure";
import { OffMark, RackTile, SwapTag, WearingRack, WornName } from "./tray";
import { useDressing, type Wardrobe } from "./use-dressing";
import { Hand, WornPieces, wornKind } from "./worn-pieces";

/**
 * The round buttons beside the figure. `top` is how far down the figure the
 * button sits, and `reach` how far in from its side the pointer line ends.
 */
const SPOTS: {
  key: string;
  side: "left" | "right";
  top: number;
  reach: number;
  slots: Slot[];
  label: string;
}[] = [
  {
    key: "beauty",
    side: "right",
    top: 7,
    reach: 44,
    slots: ["beauty"],
    label: "Hair and beauty",
  },
  {
    key: "accessory",
    side: "right",
    top: 23,
    reach: 47,
    slots: ["accessory"],
    label: "Accessories",
  },
  {
    key: "bag",
    side: "right",
    top: 41,
    reach: 24,
    slots: ["bag"],
    label: "Bag",
  },
  {
    key: "layer",
    side: "left",
    top: 42,
    reach: 30,
    slots: ["layer"],
    label: "Layers",
  },
  {
    key: "body",
    side: "left",
    top: 63,
    reach: 38,
    slots: ["dress", "top", "bottom"],
    label: "Dress, top and bottom",
  },
  {
    key: "shoes",
    side: "left",
    top: 86,
    reach: 40,
    slots: ["shoes"],
    label: "Shoes",
  },
];

/**
 * Dressing an outfit, as a dress-up screen: the figure stands on the stage
 * with a round button for each part of the look, and the wearer's things hang
 * in a tray underneath, one part at a time. Tapping a piece puts it on,
 * tapping it again takes it off, and swiping across the figure flips through
 * the pieces for that part like a rack. Pieces can be dragged too: from the
 * tray onto the figure, and off the figure, back to their hangers. "Wearing"
 * narrows the tray to what is on the figure, and Undo goes back a step at a
 * time.
 */
export function Dresser({
  name,
  subtitle,
  styling,
  figure,
  packingHref,
  onStyling,
  ...wardrobe
}: Wardrobe & {
  /** The outfit's name, who and when it is for, and its styling note. */
  name: string;
  subtitle: string;
  styling: string | null;
  /** What the wearer looks like. */
  figure?: Figure;
  /** Where the bag leads: the wearer's packing list. */
  packingHref: string;
  onStyling: (text: string) => Promise<unknown>;
}) {
  const {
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
    tap,
    swap,
    flipRack,
    addTyped,
    adding,
    setAdding,
    showAdd,
    drop,
    lifted,
    setInHand,
    standProps,
    tapWorn,
    wearingOnly,
    toggleWearing,
    looking,
    setPicked,
    coatOff,
    setCoatOff,
    restyle,
    undo,
    packed,
    pack,
    justPacked,
  } = useDressing(wardrobe);
  const label = SLOTS[slot].toLowerCase();
  const hasLayer = wearing.some((piece) => piece.slot === "layer");
  const packedCount = wearing.filter((piece) =>
    packed.includes(piece.id),
  ).length;
  const uncolored = uncoloredPiece(wearing);

  return (
    <DragArea
      onDrop={drop}
      className="lg:grid lg:grid-cols-[500px_minmax(0,1fr)] lg:items-start lg:gap-5"
    >
      <DropTarget
        id="stage"
        className={`stage relative -mx-5 h-[min(404px,56dvh)] min-h-80 overflow-hidden sm:mx-0 sm:rounded-[26px] lg:sticky lg:top-3 lg:h-[min(580px,72dvh)] ${lifted ? "after:hidden!" : ""}`}
      >
        {/* On a phone the coat's button starts a third of the way down, and
            the title, who it is for and the note share the room above it. */}
        <div className="absolute top-3 left-4 z-[1] w-[124px]">
          <h1
            className={`line-clamp-3 pb-0.5 font-display leading-[1.05] max-[360px]:line-clamp-2 lg:text-[27px] ${
              name.length > 12 ? "text-[20px]" : "text-[27px]"
            }`}
          >
            {name}
          </h1>
          <p
            className={`mt-0.5 text-sm leading-tight font-semibold max-[360px]:line-clamp-1 lg:line-clamp-none ${
              name.length > 24 ? "line-clamp-1" : "line-clamp-2"
            }`}
          >
            {subtitle}
          </p>
          <div
            className={wearing.length === 0 && !styling ? "max-lg:hidden" : ""}
          >
            <StylingNote styling={styling} onSave={onStyling} />
          </div>
          {wearing.length === 0 && (
            <p
              className={`mt-1.5 text-sm text-muted-foreground ${
                styling ? "max-lg:hidden" : ""
              }`}
            >
              Nothing on yet
            </p>
          )}
        </div>

        <div
          {...standProps}
          className="absolute top-[9px] bottom-[9px] left-[112px]"
        >
          <OutfitFigure
            pieces={onFigure}
            label={`${name} outfit`}
            styling={styling}
            figure={figure}
            withoutLayers={coatOff}
          >
            <FigureZones
              onTap={(zone) => open(partAt(zone, "tap"))}
              onSwipe={(zone, step) => flipRack(partAt(zone, "swipe"), step)}
            />
            <WornPieces pieces={liftable} onOpen={tapWorn} />
            {SPOTS.map((spot) => {
              const part = partOf(spot.slots);
              const Icon = SLOT_ICONS[part];
              const here = wearing.filter((piece) =>
                spot.slots.includes(piece.slot),
              );
              const toPack = here
                .filter((piece) => !packed.includes(piece.id))
                .map((piece) => piece.id);
              const isOpen = !wearingOnly && spot.slots.includes(slot);
              const edge = spot.side === "left" ? "left" : "right";
              return (
                <div key={spot.key}>
                  <span
                    aria-hidden
                    className="pointer-events-none absolute h-px bg-foreground/35"
                    style={{
                      top: `${spot.top}%`,
                      [edge]: -13,
                      width: `calc(13px + ${spot.reach}%)`,
                    }}
                  >
                    <span
                      className="absolute -top-[2.5px] size-1.5 rounded-full bg-foreground"
                      style={{ [edge === "left" ? "right" : "left"]: -3 }}
                    />
                  </span>
                  <button
                    type="button"
                    aria-label={
                      here.length === 0
                        ? spot.label
                        : `${spot.label}: ${here.map((piece) => piece.name).join(", ")}, ${
                            toPack.length === 0 ? "packed" : "not packed yet"
                          }`
                    }
                    aria-pressed={isOpen}
                    className={`hotspot press absolute cursor-pointer ${isOpen ? "hotspot-on" : ""}`}
                    style={{ top: `calc(${spot.top}% - 21px)`, [edge]: -55 }}
                    onClick={() => open(part)}
                  >
                    <Icon className="size-5" aria-hidden />
                    {here.length > 0 &&
                      (toPack.length === 0 ? (
                        <span className="absolute -top-0.5 -right-0.5 grid size-3.5 place-items-center rounded-full bg-brand text-white">
                          <Check className="size-2.5 stroke-[3]" aria-hidden />
                        </span>
                      ) : (
                        <span className="absolute -top-0.5 -right-0.5 size-3.5 rounded-full border-2 border-hot bg-white" />
                      ))}
                  </button>
                  {toPack.length > 0 && (
                    <button
                      type="button"
                      aria-label={`Mark ${spot.label.toLowerCase()} as packed`}
                      className="press label-tiny absolute w-[68px] cursor-pointer py-1 text-center text-hot"
                      style={{ top: `calc(${spot.top}% + 25px)`, [edge]: -68 }}
                      onClick={() => pack(toPack, true)}
                    >
                      To pack
                    </button>
                  )}
                </div>
              );
            })}
          </OutfitFigure>
        </div>

        {hasLayer && (
          <div
            role="radiogroup"
            aria-label="Coat"
            className="absolute top-[58%] right-4 z-[1] flex flex-col rounded-[18px] border border-border bg-white p-0.5"
          >
            {[false, true].map((off) => (
              // biome-ignore lint/a11y/useSemanticElements: two words in one pill, styled as a switch
              <button
                key={String(off)}
                type="button"
                role="radio"
                aria-checked={coatOff === off}
                className={`press label-tiny h-7 cursor-pointer rounded-full px-2.5 ${
                  coatOff === off
                    ? "bg-foreground text-background"
                    : "text-muted-foreground"
                }`}
                onClick={() => setCoatOff(off)}
              >
                {off ? "Coat off" : "Coat on"}
              </button>
            ))}
          </div>
        )}

        <Link
          href={packingHref}
          aria-label={
            wearing.length === 0
              ? "Open packing"
              : `${packedCount} of ${wearing.length} pieces of this outfit packed. Open packing`
          }
          className="press absolute right-4 bottom-3 z-[1] grid size-[62px] place-items-center content-center gap-0.5 rounded-[20px] bg-white text-brand ring-2 ring-brand"
        >
          <Suitcase
            key={packedCount}
            className={`size-6 ${justPacked ? "animate-hop" : ""}`}
            aria-hidden
          />
          <span className="label-tiny text-foreground">
            {wearing.length === 0
              ? "Pack"
              : `${packedCount} of ${wearing.length}`}
          </span>
        </Link>

        <ol aria-label="Wearing" className="sr-only">
          {SLOT_VALUES.filter((value) =>
            wearing.some((piece) => piece.slot === value),
          ).map((value) => (
            <li key={value}>
              {SLOTS[value]}:{" "}
              {wearing
                .filter((piece) => piece.slot === value)
                .map((piece) => piece.name)
                .join(", ")}
            </li>
          ))}
        </ol>
      </DropTarget>

      <DropTarget
        id="tray"
        accepts={wearing.map((piece) => wornKind(piece.id))}
        className="relative z-[2] -mx-2.5 mt-2 rounded-[26px] sm:mx-0 lg:mt-0"
      >
        <section aria-label="Things to wear" className="tray px-3 pt-1.5 pb-3">
          <div className="flex h-10 items-center gap-1.5">
            <button
              type="button"
              aria-pressed={wearingOnly}
              className={`press inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-full pr-3 pl-2 text-sm font-bold ${
                wearingOnly
                  ? "bg-foreground text-background"
                  : "bg-secondary text-foreground"
              }`}
              onClick={toggleWearing}
            >
              <PersonStanding className="size-[18px]" aria-hidden />
              Wearing {wearing.length}
            </button>
            <div
              role="tablist"
              aria-label="Part of the outfit"
              className="flex h-10 min-w-0 flex-1 items-center gap-0.5 overflow-x-auto pr-1 [mask-image:linear-gradient(to_right,black_calc(100%-28px),transparent)] [scrollbar-width:none]"
            >
              {tabs.map((value) => {
                const Icon = SLOT_ICONS[value];
                const isOpen = !wearingOnly && value === slot;
                return (
                  <button
                    key={value}
                    type="button"
                    role="tab"
                    id={`part-${value}`}
                    aria-selected={isOpen}
                    aria-label={SLOTS[value]}
                    className={
                      isOpen
                        ? "press inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-foreground pr-3.5 pl-2.5 text-sm font-bold text-background"
                        : `press grid size-9 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-accent ${
                            bySlot.has(value) ? "" : "opacity-45"
                          }`
                    }
                    onClick={() => open(value)}
                  >
                    <Icon className="size-[18px]" aria-hidden />
                    {isOpen && SLOTS[value]}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="mb-1 flex min-h-11 items-center justify-between gap-2">
            <div aria-live="polite" className="flex min-w-0 flex-wrap gap-x-3">
              {wearingOnly && !looking && (
                <span className="font-display text-[17px] leading-tight">
                  {wearing.length === 0
                    ? "Nothing on yet"
                    : "Tap a piece to change or swap it"}
                </span>
              )}
              {!wearingOnly && wornHere.length === 0 && (
                <span className="font-display text-[17px] leading-tight">
                  No {label} on
                </span>
              )}
              {(wearingOnly
                ? wearing.filter((each) => each === looking)
                : wornHere
              ).map((piece) => (
                <WornName
                  key={piece.id}
                  piece={piece}
                  onRestyle={(restyled) => restyle(piece.id, restyled)}
                />
              ))}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              {wearingOnly && looking && (
                <SwapTag piece={looking} onSwap={() => open(looking.slot)} />
              )}
              {!wearingOnly && (
                <span
                  className={`label-tiny text-muted-foreground ${undo ? "hidden sm:inline" : ""}`}
                >
                  {wornHere.length} of {pieces.length}
                </span>
              )}
              {undo && (
                <button
                  type="button"
                  aria-label={undo.label}
                  title={undo.label}
                  className="tool press -mr-1.5"
                  onClick={undo.run}
                >
                  <Undo2 className="size-4" aria-hidden /> Undo
                </button>
              )}
            </div>
          </div>

          <div className="relative mt-1">
            <div
              aria-hidden
              className="absolute inset-x-0 top-0 h-0.5 bg-foreground lg:hidden"
            />
            <ul className="flex touch-pan-x gap-1.5 overflow-x-auto pb-1 lg:flex-wrap lg:gap-y-3 lg:overflow-visible">
              {wearingOnly && (
                <WearingRack
                  pieces={wearing}
                  picked={looking?.id}
                  onPick={(piece) => setPicked(piece.id)}
                  onTakeOff={(piece) => swap([piece.id], null)}
                />
              )}
              {!wearingOnly && pieces.length > 0 && (
                <li className="w-[76px] shrink-0">
                  <button
                    type="button"
                    aria-label={`No ${label}`}
                    aria-pressed={wornHere.length === 0}
                    className="press block w-full cursor-pointer text-center"
                    onClick={() => {
                      if (wornHere.length > 0) {
                        swap(
                          wornHere.map((piece) => piece.id),
                          null,
                        );
                      }
                    }}
                  >
                    <TileHook faded />
                    <span className="tile tile-empty mx-auto grid place-items-center">
                      <Ban
                        className="size-[22px] text-muted-foreground/70"
                        aria-hidden
                      />
                    </span>
                    <span className="label-tiny mt-1 block truncate text-muted-foreground">
                      None
                    </span>
                  </button>
                </li>
              )}
              {!wearingOnly &&
                pieces.map((piece) => {
                  const isOn = on.includes(piece.id);
                  return (
                    <li
                      key={piece.id}
                      data-hanger={piece.id}
                      className="w-[76px] shrink-0"
                    >
                      <DragPiece
                        id={piece.id}
                        aria-label={piece.name}
                        aria-pressed={isOn}
                        title={
                          piece.size
                            ? `${piece.name}, size ${piece.size}`
                            : piece.name
                        }
                        className="w-full text-center"
                        onActivate={() => tap(piece)}
                      >
                        <RackTile piece={{ ...piece, slot }} on={isOn}>
                          {isOn && (
                            <OffMark className="animate-land absolute -top-px -right-px" />
                          )}
                        </RackTile>
                      </DragPiece>
                    </li>
                  );
                })}
              {!wearingOnly && pieces.length > 0 && (
                <li className="w-[76px] shrink-0">
                  <button
                    type="button"
                    aria-label="Add another"
                    aria-expanded={adding}
                    className="press block w-full cursor-pointer text-center"
                    onClick={() => setAdding(!adding)}
                  >
                    <TileHook faded />
                    <span className="tile tile-empty mx-auto grid place-items-center">
                      <Plus className="size-6" aria-hidden />
                    </span>
                    <span className="label-tiny mt-1 block truncate text-muted-foreground">
                      Add
                    </span>
                  </button>
                </li>
              )}
            </ul>
          </div>

          {showAdd && (
            <div className="mt-2">
              {pieces.length === 0 && (
                <p className="mb-2 text-sm text-muted-foreground">
                  Nothing under {label} yet. Type it here and it goes straight
                  on.
                </p>
              )}
              <QuickAdd
                onAdd={(text) => addTyped(text)}
                label={`Add to ${label}`}
                placeholder={`Add to ${label}…`}
                suggestions={GARMENT_SUGGESTIONS.filter(
                  (name) => slotByName(name) === slot,
                )}
                preview={(typed) => {
                  const look = lookWith(typed, slotTyped(typed, slot));
                  return (
                    look && (
                      <p className="mt-2 flex items-center gap-3 text-sm text-muted-foreground">
                        <LookPicture look={look} size={64} />
                        {summaryOf(look)}
                      </p>
                    )
                  );
                }}
              />
            </div>
          )}
        </section>
      </DropTarget>

      {uncolored && (
        <p className="mt-3 text-sm text-muted-foreground lg:col-start-2">
          {uncolored} has no color yet. Put one in its name, or open it here and
          tap Change.
        </p>
      )}

      {justPacked && (
        <div className="pointer-events-none fixed inset-x-0 bottom-5 z-30 flex justify-center px-4">
          <output className="pointer-events-auto flex max-w-md items-center gap-3 rounded-full bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
            <span className="py-1.5">
              Packed{" "}
              {justPacked.length === 1
                ? "1 piece"
                : `${justPacked.length} pieces`}
            </span>
            <button
              type="button"
              className="min-h-9 shrink-0 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25"
              onClick={() => pack(justPacked, false)}
            >
              Undo
            </button>
          </output>
        </div>
      )}
      <Hand worn={on} onChange={setInHand} />
    </DragArea>
  );
}

/** The styling note under the outfit's name. Tapping it edits it in place. */
function StylingNote({
  styling,
  onSave,
}: {
  styling: string | null;
  onSave: (text: string) => Promise<unknown>;
}) {
  const [note, setNote] = useOptimistic(styling ?? "");
  const [editing, setEditing] = useState(false);
  const [, startTransition] = useTransition();

  if (editing) {
    return (
      <textarea
        // biome-ignore lint/a11y/noAutofocus: it appears because it was tapped
        autoFocus
        aria-label="Styling note"
        defaultValue={note}
        rows={3}
        maxLength={500}
        placeholder="Sleek bun, red lip"
        className="mt-1.5 w-full resize-none rounded-lg border border-border bg-white/90 p-1.5 font-display text-[16px] leading-tight italic"
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.blur();
          }
          if (event.key === "Escape") setEditing(false);
        }}
        onBlur={(event) => {
          const text = event.currentTarget.value.trim();
          setEditing(false);
          if (text === note) return;
          startTransition(async () => {
            setNote(text);
            await saved(() => onSave(text));
          });
        }}
      />
    );
  }
  return (
    <button
      type="button"
      aria-label={note ? `Styling note: ${note}. Edit` : "Add a styling note"}
      className={
        note
          ? "as-typed mt-1.5 line-clamp-1 cursor-pointer lg:line-clamp-4 text-left font-display text-[17px] leading-tight italic"
          : "label-tiny mt-2 cursor-pointer text-left text-muted-foreground underline decoration-dotted underline-offset-4"
      }
      onClick={() => setEditing(true)}
    >
      {note || "Styling note"}
    </button>
  );
}
