"use client";

import { ArrowUpToLine, Trash2 } from "lucide-react";
import { type ComponentProps, type MouseEvent, memo } from "react";
import { iconFor, SLOT_ICONS } from "@/components/icons";
import { ChoiceCard } from "@/components/kit/day";
import { MENU_PANEL, MENU_ROW } from "@/components/kit/menu-style";
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuItem,
  ContextMenuTrigger,
} from "@/components/ui/context-menu";
import { cn } from "@/lib/utils";
import { CHOICE_LETTERS } from "../choices";
import { PiecePicture } from "../croquis/piece-picture";
import { slotFor } from "../garments";
import { OutfitFigure } from "../outfit-figure";
import { choiceNames } from "./choice-names";
import { useRoom } from "./dressing";
import styles from "./room.module.css";

/** Opens the menu of the card that is on her already, as holding it does. */
function openMenu({ currentTarget }: MouseEvent<HTMLButtonElement>) {
  const { left, bottom } = currentTarget.getBoundingClientRect();
  currentTarget.dispatchEvent(
    new MouseEvent("contextmenu", {
      bubbles: true,
      cancelable: true,
      clientX: left,
      clientY: bottom + 6,
    }),
  );
}

/**
 * She is drawn again only when what she wears on this card changes, not with
 * every tap in the room.
 */
const CardFigure = memo(
  OutfitFigure,
  (before, after) => drawnFrom(before) === drawnFrom(after),
);
const drawnFrom = ({
  pieces,
  styling,
  figure,
}: ComponentProps<typeof OutfitFigure>) =>
  JSON.stringify([
    pieces.map(({ name, slot, look }) => [name, slot, look]),
    styling,
    figure,
  ]);

/**
 * The choices of this look as cards, A on top. A tap puts one on her. Holding
 * a card, a right click, or a second tap offers to make it A or remove it.
 */
export function ChoiceStack() {
  const room = useRoom();
  const { looks, shown } = room;
  if (looks.length < 2) return null;
  const closet = room.closet.map((piece) => ({
    ...piece,
    slot: slotFor(piece),
  }));
  const names = choiceNames(looks, closet);

  return (
    <section aria-label="Choices" className={styles.choices}>
      {looks.map((worn, at) => {
        const choice = at + 1;
        const letter = CHOICE_LETTERS[at];
        const pieces = closet.filter((piece) => worn.includes(piece.id));
        const missing = pieces.filter(
          (piece) => !room.packed.includes(piece.id),
        );
        return (
          <ContextMenu key={letter}>
            <ContextMenuTrigger asChild disabled={room.locked}>
              <ChoiceCard
                letter={letter}
                name={names[at]}
                toPack={missing.length}
                missing={missing.slice(0, 3).map((piece) => {
                  const Icon = iconFor(piece.name, SLOT_ICONS[piece.slot]);
                  return (
                    <PiecePicture
                      key={piece.id}
                      name={piece.name}
                      slot={piece.slot}
                      changes={piece.look}
                      size={20}
                      fallback={<Icon className="size-5" />}
                    />
                  );
                })}
                chosen={choice === shown}
                onClick={(event) => {
                  if (choice !== shown) room.show(choice);
                  else if (!room.refuse()) openMenu(event);
                }}
                className="press cursor-pointer select-none"
              >
                <span className="block h-[88px]">
                  <CardFigure
                    pieces={pieces}
                    label=""
                    styling={room.note}
                    figure={room.figure}
                  />
                </span>
              </ChoiceCard>
            </ContextMenuTrigger>
            <ContextMenuContent className={MENU_PANEL}>
              {choice > 1 && (
                <ContextMenuItem
                  className={MENU_ROW}
                  onSelect={() => room.makeA(choice)}
                >
                  <ArrowUpToLine aria-hidden /> Make this A
                </ContextMenuItem>
              )}
              <ContextMenuItem
                className={MENU_ROW}
                onSelect={() => room.removeLook(choice)}
              >
                <Trash2 aria-hidden /> Remove choice {letter}
              </ContextMenuItem>
            </ContextMenuContent>
          </ContextMenu>
        );
      })}
    </section>
  );
}

/** After a swap: keeps what she wore before as a choice beside this one. */
export function KeepBoth({ className }: { className?: string }) {
  const { keepBoth, looks, shown } = useRoom();
  if (!keepBoth) return null;
  const letters = [CHOICE_LETTERS[shown - 1], CHOICE_LETTERS[looks.length]];
  return (
    <button
      type="button"
      aria-label={`Keep both, as choices ${letters.join(" and ")}`}
      onClick={keepBoth}
      className={cn(
        "press inline-flex h-11 shrink-0 cursor-pointer items-center gap-1 rounded-[15px] bg-foreground pr-3 pl-2 text-[13.5px] font-extrabold text-white lg:gap-[7px] lg:pr-3.5 lg:text-sm",
        className,
      )}
    >
      {letters.map((letter) => (
        <span
          key={letter}
          aria-hidden
          className="grid size-[19px] place-items-center rounded-[6px] bg-white text-xs text-foreground last-of-type:mr-0.5 lg:size-[22px] lg:text-[13px]"
        >
          {letter}
        </span>
      ))}
      Keep both
    </button>
  );
}
