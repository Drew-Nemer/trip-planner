"use client";

import { CircleCheck, ClipboardPaste, ImageUp, Mail } from "lucide-react";
import { type ReactNode, useRef, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { fromClipboard } from "@/features/add-plan/clipboard";
import { usePicture } from "@/features/add-plan/use-picture";
import type { ReadPlan } from "@/features/confirmations/read";
import { checkGmail } from "@/features/gmail/actions";
import type { Activity } from "@/lib/database.types";
import { readFor } from "./read-for";

const BUTTON =
  "press flex cursor-pointer items-center justify-center gap-2 rounded-[15px] px-2 font-extrabold disabled:cursor-default disabled:opacity-60";
/** Nothing to copy first, so where it can be had it leads. */
const GMAIL = `${BUTTON} min-h-[50px] w-full bg-[#302c7c] text-base text-white hover:bg-[#3b3691]`;
const WAY = `${BUTTON} min-h-11 min-w-0 flex-1 bg-[#302c7c]/8 text-[15px] text-[#302c7c] hover:bg-[#302c7c]/14`;
const ICON = "size-5 shrink-0";

const NOT_READ =
  "That picture couldn’t be read here. Copy the words out of it, or type them below.";

/** What was done with it, and how to take that back if anything changed. */
export type Filled = { says: string; undo?: () => Promise<boolean> };

/**
 * Fills a plan that is there already from its confirmation: out of her email,
 * what she copied, or a picture of it. It only reads. What is done with the
 * booking, and what is said about it then, is up to whoever shows this.
 */
export function FillFrom({
  plan,
  trip,
  onFound,
}: {
  plan: Pick<Activity, "id" | "category" | "title" | "day">;
  trip: {
    spaceKey: string;
    tripId: string;
    days: string[];
    /** Whether reading Gmail is set up here. */
    canReadMail: boolean;
  };
  /**
   * Saves it. Gives back what to say, such as "Filled in the time", or null
   * when it could not be saved or was said some other way.
   */
  onFound: (booking: ReadPlan) => Promise<Filled | null> | null;
}) {
  const { spaceKey, tripId, days, canReadMail } = trip;
  const [says, setSays] = useState<string | null>(null);
  const [did, setDid] = useState<Filled | null>(null);
  const [isUndoing, startUndoing] = useTransition();
  // Where the phone doesn't hand over what was copied, it is pasted by hand.
  const [byHand, setByHand] = useState(false);
  const [isLeaving, startLeaving] = useTransition();
  const picker = useRef<HTMLInputElement>(null);

  const take = async (raw: string) => {
    const read = await readFor(plan, raw, days);
    if ("problem" in read) return setSays(read.problem);
    setByHand(false);
    setSays(null);
    setDid(await onFound(read.plan));
  };
  const seen = usePicture((words) => {
    if (words === null) setSays(NOT_READ);
    else void take(words);
  });
  const paste = async () => {
    setSays(null);
    try {
      const copied = await fromClipboard();
      if (copied instanceof Blob) return await seen.read(copied);
      if (copied?.trim()) return await take(copied);
    } catch {
      // Not allowed, or not asked for: it can still be pasted by hand.
    }
    setByHand(true);
  };

  if (did) {
    const { says, undo } = did;
    return (
      <div className="as-typed flex items-center gap-2 rounded-[15px] bg-[#0f766e]/10 px-3 text-[15px] leading-5 font-bold text-[#094d48]">
        <CircleCheck
          className="size-5 shrink-0"
          strokeWidth={2.2}
          aria-hidden
        />
        <output className="min-w-0 flex-1 py-2.5 text-pretty">{says}</output>
        {undo && (
          <button
            type="button"
            disabled={isUndoing}
            onClick={() =>
              startUndoing(async () => {
                if (await undo()) setDid(null);
              })
            }
            className="press -mr-3 min-h-11 shrink-0 cursor-pointer self-stretch px-3 underline underline-offset-3 disabled:cursor-default disabled:opacity-60"
          >
            Undo
          </button>
        )}
      </div>
    );
  }
  return (
    <section aria-label="Fill it in from the confirmation">
      {canReadMail && (
        <button
          type="button"
          disabled={isLeaving}
          className={`${GMAIL} mb-2`}
          onClick={() =>
            startLeaving(async () => {
              await saved(() =>
                checkGmail(spaceKey, tripId, { planId: plan.id }),
              );
            })
          }
        >
          <Mail className={ICON} strokeWidth={2.1} aria-hidden />
          Check my Gmail
        </button>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          className={WAY}
          disabled={seen.isReading}
          onClick={() => void paste()}
        >
          <ClipboardPaste className={ICON} strokeWidth={2.1} aria-hidden />
          Paste it
        </button>
        <button
          type="button"
          className={WAY}
          disabled={seen.isReading}
          onClick={() => {
            setSays(null);
            picker.current?.click();
          }}
        >
          <ImageUp className={ICON} strokeWidth={2.1} aria-hidden />
          Picture
        </button>
        <input
          ref={picker}
          type="file"
          accept="image/*"
          aria-label="A picture of the confirmation"
          className="hidden"
          onChange={(event) => {
            const picture = event.target.files?.[0];
            if (picture) void seen.read(picture);
            // So choosing the same one again counts as choosing.
            event.target.value = "";
          }}
        />
      </div>
      {byHand && (
        <textarea
          // biome-ignore lint/a11y/noAutofocus: she just asked to paste
          autoFocus
          rows={3}
          aria-label="Paste the confirmation here"
          placeholder="Hold here, then tap Paste"
          className="input mt-2 min-h-20"
          onPaste={(event) => {
            const raw = event.clipboardData.getData("text");
            if (!raw.trim()) return;
            event.preventDefault();
            void take(raw);
          }}
        />
      )}
      <div aria-live="polite">
        {seen.isReading ? (
          <Says>Reading the picture…</Says>
        ) : (
          says && <Says>{says}</Says>
        )}
      </div>
    </section>
  );
}

function Says({ children }: { children: ReactNode }) {
  return (
    <p className="as-typed mt-2 text-[15px] leading-5 font-bold text-pretty">
      {children}
    </p>
  );
}
