"use client";

import { Camera } from "lucide-react";
import {
  startTransition as later,
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { fetchPicture, savePhoto, showPhoto } from "./actions";
import type { PhotoKind } from "./kinds";
import { shrink } from "./shrink";

/** A plan's own photo, and what can be done with it. */
export type OwnPhoto = {
  /** What to show: the kept photo, or the one on its way. Null for none. */
  shown: string | null;
  busy: boolean;
  /** Why the last one could not be added, in words to show. */
  problem: string | null;
  add: (picture: Blob) => void;
  /** Adds the picture a pasted link points to. */
  addFrom: (link: string) => void;
  takeOff: () => void;
  /** Shows the one that was taken off again. */
  putBack: () => void;
};

/** The picture that is kept now, so a change can be taken back. */
async function copyOf(photo: string): Promise<Blob | null> {
  try {
    const answer = await fetch(photo);
    return answer.ok ? await answer.blob() : null;
  } catch {
    return null;
  }
}

/**
 * What can be done with a plan's own photo, or with the picture of its
 * ticket. Adding, changing and taking off a photo happen at once and say so,
 * with Undo. An opened ticket has its own place for such a notice.
 */
export function usePhoto(
  spaceKey: string,
  planId: string,
  photo: string | null,
  kind: PhotoKind = "photo",
): OwnPhoto {
  // Shown straight from the phone until the kept one arrives.
  const [onItsWay, setOnItsWay] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, startTransition] = useTransition();
  useEffect(
    () => () => {
      if (onItsWay) URL.revokeObjectURL(onItsWay);
    },
    [onItsWay],
  );
  const start = (work: () => Promise<void>) => {
    // Outside the transition, which would hold these back until it is done.
    setProblem(null);
    setOnItsWay(null);
    startTransition(work);
  };

  const keep = async (picture: Blob): Promise<boolean> => {
    const form = new FormData();
    form.set("photo", picture, "photo");
    let kept = false;
    await saved(async () => {
      const result = await savePhoto(spaceKey, planId, form, kind);
      kept = result.ok;
      if (!result.ok) setProblem(result.error);
    });
    return kept;
  };
  const show = (on: boolean) =>
    saved(() => showPhoto(spaceKey, planId, on, kind));
  /** Says what was done. The plan may be closed by the time Undo is pressed. */
  const say = (text: string, undo: (() => Promise<unknown>) | null) => {
    if (kind === "ticket") return;
    toast(text, {
      action: undo
        ? {
            label: "Undo",
            onClick: () =>
              later(async () => {
                await undo();
              }),
          }
        : undefined,
    });
  };

  const put = async (picture: Blob) => {
    const small = await shrink(picture);
    if (!small) {
      setProblem(
        "That photo can’t be opened here. A JPEG, a PNG or a screenshot will work.",
      );
      return;
    }
    setOnItsWay(URL.createObjectURL(small));
    const before = photo && (await copyOf(photo));
    if (await keep(small)) {
      if (!photo) say("Photo added", () => show(false));
      else say("Photo changed", before ? () => keep(before) : null);
    }
  };

  return {
    shown: (busy && onItsWay) || photo,
    busy,
    problem,
    add: (picture) => start(() => put(picture)),
    addFrom: (link) =>
      start(async () => {
        await saved(async () => {
          const found = await fetchPicture(spaceKey, planId, link);
          if (found.ok) await put(new Blob([found.bytes]));
          else setProblem(found.error);
        });
      }),
    takeOff: () =>
      start(async () => {
        if (await show(false)) say("Photo removed", () => show(true));
      }),
    putBack: () =>
      start(async () => {
        await show(true);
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
      <button type="button" className={BUTTON} onClick={choose}>
        <Camera className="size-4" aria-hidden /> Add your photo
      </button>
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
