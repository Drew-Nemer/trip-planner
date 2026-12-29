"use client";

import { Plus, X } from "lucide-react";
import type { Ref } from "react";
import { ShelfThing } from "@/components/kit/day";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { readPastedList } from "@/lib/pasted-list";
import { cn } from "@/lib/utils";
import { guessCategory } from "../categories";
import { usePacking } from "../selection";
import { Drawn } from "./drawn";
import type { Typing } from "./use-typing";

/**
 * The field that things are typed into, right where they go: on the shelf of
 * an open bag, or above its list. Enter adds, and it stays ready for the next.
 */
export function TypeIn({
  typing,
  into,
  field,
  onFocus,
  onClose,
  className,
}: {
  typing: Typing;
  /** The bag's name, or null for the whole list. */
  into: string | null;
  field?: Ref<HTMLInputElement>;
  onFocus?: () => void;
  /** Puts the field away again, where it only shows when asked for. */
  onClose?: () => void;
  className?: string;
}) {
  const { leg } = usePacking();
  const { value, setValue, who, choices } = typing;
  return (
    <form
      className={cn("flex items-center gap-2", className)}
      onSubmit={(event) => {
        event.preventDefault();
        typing.add();
      }}
    >
      <span className="relative min-w-0 flex-1">
        <input
          ref={field}
          value={value}
          onFocus={onFocus}
          onChange={(event) => setValue(event.target.value)}
          onPaste={(event) => {
            // A box of one line would run a pasted list together.
            const things = readPastedList(event.clipboardData.getData("text"));
            if (!things) return;
            event.preventDefault();
            typing.add(things.join("\n"));
          }}
          onKeyDown={(event) => {
            if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
            if (value) setValue("");
            else onClose?.();
          }}
          className={cn("input as-typed bg-white!", value && "pr-11")}
          aria-label={into ? `Add to ${into}` : "Add or find a thing"}
          placeholder={
            leg === "home" ? "Got there: mug, scarf…" : "Add or find a thing"
          }
          enterKeyHint="enter"
          autoComplete="off"
        />
        {value && (
          <button
            type="button"
            aria-label="Clear"
            className="absolute inset-y-0 right-0 grid w-11 cursor-pointer place-items-center text-muted-foreground"
            onClick={() => setValue("")}
          >
            <X className="size-4" aria-hidden />
          </button>
        )}
      </span>
      {choices.length > 0 && (
        <select
          aria-label="Whose is it"
          className="input w-auto max-w-26 shrink-0 bg-white! px-2"
          value={who}
          onChange={(event) => typing.setWho(event.target.value)}
        >
          <option value="">Shared</option>
          {choices.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
          <option value={EACH_PERSON}>Each of us</option>
        </select>
      )}
      {value.trim() ? (
        <button
          type="submit"
          aria-label="Add"
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-foreground text-background"
        >
          <Plus className="size-5" aria-hidden />
        </button>
      ) : (
        onClose && (
          <button
            type="button"
            aria-label="Done adding"
            className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full hover:bg-foreground/5 lg:hidden"
            onClick={onClose}
          >
            <X className="size-5" aria-hidden />
          </button>
        )
      )}
      <span aria-live="polite" className="sr-only">
        {typing.added && `Added ${typing.added}`}
      </span>
    </form>
  );
}

/**
 * A new thing to add with one tap, drawn as it will look: what the typed words
 * could mean, or something this trip asks for.
 */
export function Offer({
  name,
  onAdd,
  why,
  onTurnDown,
  className = "w-17!",
}: {
  name: string;
  onAdd: () => void;
  /** A few words on why it is offered: "Rain on Tuesday". */
  why?: string;
  /** Puts a small cross in its corner, for "not on this trip". */
  onTurnDown?: () => void;
  /** Its width, like the things it stands among. */
  className?: string;
}) {
  return (
    <span className="relative shrink-0 self-start">
      <button
        type="button"
        aria-label={why ? `Add ${name}. ${why}` : `Add ${name}`}
        className="relative block w-full cursor-pointer"
        // The field keeps the cursor, ready for the next one.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onAdd}
      >
        <ShelfThing name={name} className={className}>
          <span className="opacity-55">
            <Drawn
              item={{
                name,
                category: guessCategory(name),
                slot: null,
                look: null,
              }}
            />
          </span>
        </ShelfThing>
        {why && (
          <span className="line-clamp-2 px-0.5 text-center text-[11px] leading-3.5 text-muted-foreground">
            {why}
          </span>
        )}
        <Plus
          className={cn(
            "absolute top-1 size-4 rounded-[5px] bg-foreground p-0.5 text-background",
            onTurnDown ? "left-1" : "right-1",
          )}
          strokeWidth={3}
          aria-hidden
        />
      </button>
      {onTurnDown && (
        <button
          type="button"
          aria-label={`Not ${name} this time`}
          className="absolute -top-1.5 -right-1.5 grid size-9 cursor-pointer place-items-center text-muted-foreground"
          onMouseDown={(event) => event.preventDefault()}
          onClick={onTurnDown}
        >
          <X className="size-3.5" aria-hidden />
        </button>
      )}
    </span>
  );
}
