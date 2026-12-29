"use client";

import { Camera } from "lucide-react";
import { useId, useState } from "react";

/**
 * The saved picture of a ticket. A code alone gets the size a scanner likes;
 * a tall screenshot or a wide barcode gets the whole width.
 */
export function TicketPicture({ src, busy }: { src: string; busy: boolean }) {
  const [square, setSquare] = useState(true);
  return (
    // biome-ignore lint/performance/noImgElement: a private picture, already small
    <img
      src={src}
      alt="The ticket"
      draggable={false}
      onLoad={({ currentTarget: { naturalWidth: w, naturalHeight: h } }) =>
        setSquare(w < h * 1.3 && h < w * 1.3)
      }
      className={`${square ? "aspect-square w-67.5 object-contain sm:w-50" : "w-full"} ${busy ? "opacity-60" : ""}`}
    />
  );
}

/** Where a booking number is typed or pasted. */
export function NumberForm({
  button,
  optional = false,
  draft,
  onDraft,
  saving,
  onSave,
}: {
  button: string;
  /** Saves without one too. */
  optional?: boolean;
  /** What was typed before and not saved, and where to keep it. */
  draft: string;
  onDraft: (typed: string) => void;
  saving: boolean;
  onSave: (code: string | null) => void;
}) {
  const id = useId();
  return (
    <form
      className="mt-3 w-full max-w-80 space-y-2.5"
      onSubmit={(event) => {
        event.preventDefault();
        const typed = String(new FormData(event.currentTarget).get("code"));
        onSave(typed.trim() || null);
      }}
    >
      <label htmlFor={id} className="sr-only">
        Booking number
      </label>
      <input
        id={id}
        name="code"
        defaultValue={draft}
        onChange={(event) => onDraft(event.target.value)}
        required={!optional}
        maxLength={80}
        autoComplete="off"
        autoCapitalize="characters"
        spellCheck={false}
        placeholder={optional ? "Booking number, if any" : "Booking number"}
        className="input min-h-13 text-center text-lg font-bold"
      />
      <button
        type="submit"
        disabled={saving}
        className="press min-h-14.5 w-full cursor-pointer rounded-[19px] bg-foreground text-base font-extrabold text-background disabled:opacity-60"
      >
        {saving ? "Saving…" : button}
      </button>
    </form>
  );
}

/** Picks a picture of the ticket, or takes one. */
export function AddPicture({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (file: File) => void;
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-bold text-foreground/80 hover:text-foreground has-focus-visible:outline-2">
      <Camera className="size-4.5" aria-hidden />
      {busy ? "Saving…" : "Add a picture of the ticket"}
      <input
        type="file"
        accept="image/*"
        disabled={busy}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So choosing the same picture again counts as choosing.
          event.target.value = "";
          if (file) onPick(file);
        }}
      />
    </label>
  );
}
