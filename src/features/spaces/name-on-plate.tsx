"use client";

import { Pencil } from "lucide-react";
import { type ComponentProps, useState, useTransition } from "react";
import { frost } from "@/components/kit/day/frost";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { cn } from "@/lib/utils";
import styles from "./figure-picker.module.css";

/**
 * Someone's name on a plate under their feet, typed right there. In a form
 * it is the field `name`. With `onSave` it needs no form: it saves when they
 * are done typing, and an empty plate goes back to the name it had.
 */
export function NameOnPlate({
  value,
  onSave,
  className,
  ...input
}: {
  /** Null when nobody has said it yet. */
  value: string | null;
  /**
   * `was` is the name when the typing began. Gives back the one that is saved
   * now, or null when they were taken out.
   */
  onSave?: (name: string, was: string) => Promise<string | null>;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "onBlur">) {
  const [typed, setTyped] = useState(value ?? "");
  /** The saved name, as far as it stands here. */
  const [known, setKnown] = useState(value ?? "");
  const [latest, setLatest] = useState(value);
  const [, startTransition] = useTransition();
  const { placeholder = "Your name" } = input;

  // Renamed on another phone: it shows here too, but never over what is typed.
  if (onSave && value !== latest) {
    setLatest(value);
    if (typed === known) stands(value ?? "");
  }
  function stands(name: string) {
    setKnown(name);
    setTyped(name);
  }

  function save(
    onSaved: NonNullable<typeof onSave>,
    next = typed.trim(),
    was = known,
  ) {
    if (!next || next === was) return setTyped(was);
    stands(next);
    startTransition(async () => {
      const did: { now: string | null } = { now: null };
      const worked = await saved(async () => {
        did.now = await onSaved(next, was);
      });
      const { now } = did;
      if (!worked) return setKnown(was);
      if (now === next) return;
      if (now === null) {
        toast(`${was} was taken out on another device`);
        return;
      }
      stands(now);
      toast(`Just renamed ${now} on another device`, {
        action: { label: "Use mine", onClick: () => save(onSaved, next, now) },
      });
    });
  }

  return (
    <label className={cn(frost("open"), styles.plate, className)}>
      <span className={cn(styles.words, "as-typed")}>
        <span aria-hidden>{typed || placeholder}</span>
        <input
          name="name"
          size={1}
          aria-label="First name"
          maxLength={40}
          autoComplete="off"
          enterKeyHint="done"
          onKeyDown={
            onSave &&
            ((event) => {
              if (event.key === "Enter") event.currentTarget.blur();
            })
          }
          {...input}
          placeholder={placeholder}
          value={typed}
          onChange={(event) => setTyped(event.target.value)}
          onBlur={onSave && (() => save(onSave))}
        />
      </span>
      <Pencil className="size-4 shrink-0 text-muted-foreground" aria-hidden />
    </label>
  );
}
