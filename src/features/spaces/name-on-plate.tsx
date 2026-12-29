"use client";

import { Pencil } from "lucide-react";
import { type ComponentProps, useState, useTransition } from "react";
import { frost } from "@/components/kit/day/frost";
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
  onSave?: (name: string) => Promise<unknown>;
} & Omit<ComponentProps<"input">, "value" | "onChange" | "onBlur">) {
  const [typed, setTyped] = useState(value ?? "");
  const [, startTransition] = useTransition();
  const { placeholder = "Your name" } = input;

  function save(onSaved: NonNullable<typeof onSave>) {
    const next = typed.trim();
    setTyped(next || (value ?? ""));
    if (next && next !== value) {
      startTransition(async () => {
        await saved(() => onSaved(next));
      });
    }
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
