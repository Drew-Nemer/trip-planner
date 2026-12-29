"use client";

import { Pencil } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { PANEL_TITLE } from "./small-panel";

type Save = () => Promise<boolean>;
export type Kept = { add: (save: Save) => () => void; keep: Save };

/**
 * What is being typed in the panel, so that it is saved before the panel
 * closes and when another app comes to the front.
 */
export function useKept(isOpen: boolean): Kept {
  const fields = useRef(new Set<Save>());
  const [kept] = useState<Kept>(() => ({
    add: (save) => {
      fields.current.add(save);
      return () => fields.current.delete(save);
    },
    keep: async () => {
      const all = await Promise.all([...fields.current].map((save) => save()));
      return all.every(Boolean);
    },
  }));
  useEffect(() => {
    if (!isOpen) return;
    const leaving = () => {
      if (document.visibilityState === "hidden") void kept.keep();
    };
    document.addEventListener("visibilitychange", leaving);
    return () => document.removeEventListener("visibilitychange", leaving);
  }, [isOpen, kept]);
  return kept;
}

/** Words that save themselves on leaving the field, and stay if that fails. */
export function useSavedWords(
  value: string,
  onSave: (value: string) => Promise<boolean>,
  kept: Kept,
) {
  const [words, setWords] = useState(value);
  const now = useRef({ words: value, saved: value, onSave });
  useEffect(() => {
    now.current.onSave = onSave;
  });
  const [save] = useState<Save>(() => async () => {
    const { words: next, saved: was } = now.current;
    if (next.trim() === was.trim()) return true;
    // Said first, so that Enter and then leaving the field don't save twice.
    now.current.saved = next;
    const worked = await now.current.onSave(next);
    if (!worked) now.current.saved = was;
    return worked;
  });
  useEffect(() => kept.add(save), [kept, save]);
  return {
    words,
    save,
    type: (next: string) => {
      now.current.words = next;
      setWords(next);
    },
  };
}

/** The name of what a panel is about. A tap on it makes it a field to type in. */
export function PanelName({
  label,
  name,
  ownName,
  kept,
  onSave,
  max = 80,
}: {
  /** What the field is, read aloud: "Name of the look". */
  label: string;
  /** What it is called now. */
  name: string;
  /** The name someone gave it, when it can also have one of its own. */
  ownName: string | null;
  kept: Kept;
  onSave: (name: string) => Promise<boolean>;
  /** The longest it can be. */
  max?: number;
}) {
  const [isTyping, setTyping] = useState(false);
  const field = useSavedWords(ownName ?? "", onSave, kept);
  if (isTyping) {
    return (
      <input
        ref={(input) => input?.focus()}
        aria-label={label}
        className={`${PANEL_TITLE} as-typed w-full rounded-lg bg-white/80 px-1.5 py-1 -ml-1.5`}
        value={field.words}
        placeholder={name}
        maxLength={max}
        enterKeyHint="done"
        onChange={(event) => field.type(event.target.value)}
        onBlur={async () => {
          if (await field.save()) setTyping(false);
        }}
        onKeyDown={(event) => {
          if (event.key === "Enter") event.currentTarget.blur();
        }}
      />
    );
  }
  return (
    <h2 className="min-h-10">
      <button
        type="button"
        aria-label={`${field.words.trim() || name}, change the name`}
        className="flex min-h-10 max-w-full cursor-text items-center gap-2.5 text-left"
        onClick={() => setTyping(true)}
      >
        <span className={`${PANEL_TITLE} as-typed line-clamp-2 break-words`}>
          {field.words.trim() || name}
        </span>
        <Pencil
          className="size-4 shrink-0 text-muted-foreground"
          strokeWidth={1.9}
          aria-hidden
        />
      </button>
    </h2>
  );
}
