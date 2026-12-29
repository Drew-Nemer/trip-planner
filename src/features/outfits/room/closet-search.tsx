"use client";

import { Plus, Search, X } from "lucide-react";
import styles from "./room.module.css";

/** The cursor is in the box as soon as it opens. */
const focusIt = (element: HTMLInputElement | null) => element?.focus();

/** Opens the box below, in the head of the closet. */
export function SearchButton({
  focused,
  onClick,
}: {
  /** The box was just closed: the keyboard goes on from here. */
  focused: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      ref={(element) => {
        if (focused) element?.focus();
      }}
      aria-label="Find a piece"
      title="Find a piece"
      className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl"
      onClick={onClick}
    >
      <Search className="size-[18px]" aria-hidden />
    </button>
  );
}

/**
 * Where she types what she is looking for, in place of the closet's menus.
 * The closet hangs only what fits the words. Enter puts on the one that is
 * left, or adds what isn't there yet.
 */
export function SearchBox({
  typed,
  onType,
  onEnter,
  onAdd,
  onClose,
}: {
  typed: string;
  onType: (typed: string) => void;
  onEnter: () => void;
  onAdd: () => void;
  onClose: () => void;
}) {
  return (
    <search className={styles.search}>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (typed.trim()) onEnter();
        }}
      >
        <Search className="size-[18px] shrink-0" aria-hidden />
        <input
          ref={focusIt}
          value={typed}
          onChange={(event) => onType(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Escape") onClose();
          }}
          aria-label="Find a piece"
          placeholder="Black turtleneck"
          enterKeyHint="search"
          autoComplete="off"
          className="h-11 min-w-0 flex-1 bg-transparent font-semibold outline-none placeholder:font-medium placeholder:text-muted-foreground"
        />
        {typed.trim() && (
          <button
            type="button"
            aria-label={`Add ${typed.trim()} and put it on`}
            title="Add it and put it on"
            className="press inline-flex h-8 shrink-0 cursor-pointer items-center gap-1 rounded-[11px] bg-white/90 px-2.5 text-[13.5px] font-bold"
            onClick={onAdd}
          >
            <Plus className="size-4" aria-hidden /> Add
          </button>
        )}
        <button
          type="button"
          aria-label="Show the whole closet"
          title="Show the whole closet"
          className="press grid size-11 shrink-0 cursor-pointer place-items-center rounded-xl"
          onClick={onClose}
        >
          <X className="size-[18px]" aria-hidden />
        </button>
      </form>
    </search>
  );
}
