"use client";

import {
  startTransition as later,
  useEffect,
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

/** What each kind is called when something was done with it. */
const NAMES: Record<PhotoKind, string> = {
  photo: "Photo",
  ticket: "Ticket picture",
};

/**
 * What can be done with a plan's own photo. Each of the three happens at
 * once and says so, with Undo: adding, changing and taking off.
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
  const say = (what: string, undo: (() => Promise<unknown>) | null) =>
    toast(`${NAMES[kind]} ${what}`, {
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
      if (!photo) say("added", () => show(false));
      else say("changed", before ? () => keep(before) : null);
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
        if (await show(false)) say("removed", () => show(true));
      }),
  };
}
