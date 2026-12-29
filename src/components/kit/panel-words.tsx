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

/**
 * Saves the words. False when that did not work. `now` is what stands there
 * after it, for a field that keeps another person's words as well.
 */
export type SaveWords = (
  words: string,
  /** The words as they were when the typing began. */
  was: string,
) => Promise<boolean | { now: string }>;

/**
 * Words that save themselves on leaving the field, and stay if that fails.
 * What the other person saves meanwhile shows here too, unless something is
 * being typed.
 */
export function useSavedWords(value: string, onSave: SaveWords, kept: Kept) {
  const [words, setWords] = useState(value);
  const saveNow = useRef(onSave);
  useEffect(() => {
    saveNow.current = onSave;
  });
  const [field] = useState(() => {
    let typed = value;
    let known = value;
    const type = (next: string) => {
      typed = next;
      setWords(next);
    };
    /** What is saved by now. It never goes over what is being typed. */
    const arrive = (next: string) => {
      if (typed.trim() !== known.trim()) return;
      known = next;
      type(next);
    };
    const save: Save = async () => {
      const [next, was] = [typed, known];
      if (next.trim() === was.trim()) return true;
      // Said first, so that Enter and then leaving the field don't save twice.
      known = next;
      const result = await saveNow.current(next, was);
      if (!result) known = was;
      else if (result !== true) arrive(result.now);
      return Boolean(result);
    };
    return { type, arrive, save };
  });
  useEffect(() => kept.add(field.save), [kept, field]);
  useEffect(() => field.arrive(value), [field, value]);
  return { words, ...field };
}

/** The name of what a panel is about. A tap on it makes it a field to type in. */
export function PanelName({
  label,
  name,
  ownName,
  kept,
  onSave,
  max = 80,
  startsTyping = false,
}: {
  /** What the field is, read aloud: "Name of the look". */
  label: string;
  /** What it is called now. */
  name: string;
  /** The name someone gave it, when it can also have one of its own. */
  ownName: string | null;
  kept: Kept;
  onSave: SaveWords;
  /** The longest it can be. */
  max?: number;
  /** Opens as the field, for when the name is what the panel is for. */
  startsTyping?: boolean;
}) {
  const [isTyping, setTyping] = useState(startsTyping);
  const field = useSavedWords(ownName ?? "", onSave, kept);
  if (isTyping) {
    return (
      <input
        ref={(input) => input?.focus()}
        data-typed-first={startsTyping || undefined}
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
