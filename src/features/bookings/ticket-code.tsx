"use client";

import { Camera } from "lucide-react";
import { useState } from "react";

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

/** Picks a picture of the ticket, or takes one. */
export function AddPicture({
  busy,
  onPick,
}: {
  busy: boolean;
  onPick: (file: File) => void;
}) {
  return (
    <label className="relative flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-bold has-focus-visible:outline-2">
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
