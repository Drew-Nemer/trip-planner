"use client";

import { Camera } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { savePhoto, showPhoto } from "./actions";
import type { PhotoKind } from "./kinds";
import { shrink } from "./shrink";

/** A plan's own photo, and what can be done with it. */
export type OwnPhoto = {
  /** What to show: the kept photo, or the one on its way. Null for none. */
  shown: string | null;
  busy: boolean;
  /** Why the last one could not be added, in words to show. */
  problem: string | null;
  /** True just after taking one off, while it can be put back. */
  takenOff: boolean;
  add: (file: File) => void;
  takeOff: () => void;
  putBack: () => void;
};

export function usePhoto(
  spaceKey: string,
  planId: string,
  photo: string | null,
  kind: PhotoKind = "photo",
): OwnPhoto {
  // Shown straight from the phone until the kept one arrives.
  const [onItsWay, setOnItsWay] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [takenOff, setTakenOff] = useState(false);
  const [busy, startTransition] = useTransition();

  return {
    shown: (busy && onItsWay) || photo,
    busy,
    problem,
    takenOff: takenOff && !photo,
    add: (file) =>
      startTransition(async () => {
        setProblem(null);
        const small = await shrink(file);
        if (!small) {
          setProblem(
            "That photo can’t be opened here. A JPEG, a PNG or a screenshot will work.",
          );
          return;
        }
        const address = URL.createObjectURL(small);
        setOnItsWay(address);
        const form = new FormData();
        form.set("photo", small, "photo.jpg");
        await saved(async () => {
          const result = await savePhoto(spaceKey, planId, form, kind);
          if (!result.ok) setProblem(result.error);
        });
        setOnItsWay(null);
        URL.revokeObjectURL(address);
      }),
    takeOff: () =>
      startTransition(async () => {
        if (await saved(() => showPhoto(spaceKey, planId, false, kind))) {
          setTakenOff(true);
        }
      }),
    putBack: () =>
      startTransition(async () => {
        await saved(() => showPhoto(spaceKey, planId, true, kind));
      }),
  };
}

// 34px to look at, 44 to touch.
const BUTTON =
  "press relative flex h-[2.125rem] cursor-pointer items-center gap-1.5 rounded-[11px] bg-white/95 px-3 text-[13px] font-semibold text-foreground shadow-sm before:absolute before:-inset-x-0.5 before:-inset-y-[5px] hover:bg-white disabled:opacity-70";

/**
 * On the picture: "Add your photo", or, once there is one, a small camera
 * that unfolds into changing it and taking it off.
 */
export function PhotoButtons({ own }: { own: OwnPhoto }) {
  const picker = useRef<HTMLInputElement>(null);
  const [open, setOpen] = useState(false);
  const choose = () => picker.current?.click();
  const has = Boolean(own.shown);
  let buttons: ReactNode;
  if (own.busy) {
    buttons = (
      <output className={BUTTON}>
        <Camera className="size-4" aria-hidden /> Saving…
      </output>
    );
  } else if (!has) {
    buttons = (
      <>
        <button type="button" className={BUTTON} onClick={choose}>
          <Camera className="size-4" aria-hidden /> Add your photo
        </button>
        {own.takenOff && (
          <button type="button" className={BUTTON} onClick={own.putBack}>
            Undo
          </button>
        )}
      </>
    );
  } else {
    buttons = (
      <>
        <button
          type="button"
          aria-label="Your photo"
          aria-expanded={open}
          className={BUTTON}
          onClick={() => setOpen(!open)}
        >
          <Camera className="size-4" aria-hidden />
        </button>
        {open && (
          <>
            <button type="button" className={BUTTON} onClick={choose}>
              Change
            </button>
            <button
              type="button"
              className={BUTTON}
              onClick={() => {
                setOpen(false);
                own.takeOff();
              }}
            >
              Remove
            </button>
          </>
        )}
      </>
    );
  }
  return (
    <div className="absolute top-2.5 left-3 flex gap-2">
      {buttons}
      <input
        ref={picker}
        type="file"
        accept="image/*"
        aria-label="Photo"
        tabIndex={-1}
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // So choosing the same photo again counts as choosing.
          event.target.value = "";
          setOpen(false);
          if (file) own.add(file);
        }}
      />
    </div>
  );
}
