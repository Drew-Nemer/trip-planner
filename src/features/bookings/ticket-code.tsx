"use client";

import { Camera, Undo2 as Undo } from "lucide-react";
import { useState } from "react";
import { usePhoto } from "@/features/photos/use-photo";

/**
 * The saved picture of a ticket. A code alone gets the size a scanner likes;
 * a tall screenshot or a wide barcode gets the whole width.
 */
export function TicketPicture({ src }: { src: string }) {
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
      className={`[-webkit-touch-callout:default] ${square ? "aspect-square w-67.5 object-contain sm:w-50" : "w-full"}`}
    />
  );
}

const LINE =
  "flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-bold";

/** Adds the picture its ticket on Bookings shows large, or takes it off. */
export function OwnTicketPicture({
  planId,
  spaceKey,
  picture,
}: {
  planId: string;
  spaceKey: string;
  /** The one that is kept, if there is one. */
  picture: string | null;
}) {
  const own = usePhoto(spaceKey, planId, picture, "ticket");
  return (
    <div>
      {own.shown ? (
        <div className="flex items-center gap-3">
          {/* biome-ignore lint/performance/noImgElement: a private picture, already small */}
          <img
            src={own.shown}
            alt="The ticket"
            className={`size-14 rounded-[10px] border border-[#111114]/10 bg-white object-contain ${own.busy ? "opacity-60" : ""}`}
          />
          <button
            type="button"
            disabled={own.busy}
            className={LINE}
            onClick={own.takeOff}
          >
            <Undo className="size-4.5" aria-hidden />
            {own.busy ? "Saving…" : "Take the picture off"}
          </button>
        </div>
      ) : (
        <label className={`relative ${LINE} has-focus-visible:outline-2`}>
          <Camera className="size-4.5" aria-hidden />
          {own.busy ? "Saving…" : "Add a picture of the ticket"}
          <input
            type="file"
            accept="image/*"
            disabled={own.busy}
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              // So choosing the same picture again counts as choosing.
              event.target.value = "";
              if (file) own.add(file);
            }}
          />
        </label>
      )}
      {own.problem && (
        <p role="alert" className="pb-2 text-sm text-destructive">
          {own.problem}
        </p>
      )}
    </div>
  );
}
