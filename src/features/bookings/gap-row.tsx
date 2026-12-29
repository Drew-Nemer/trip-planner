"use client";

import { Plus } from "lucide-react";
import Image from "next/image";
import { useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { useStartAdding } from "@/features/add-plan/adding";
import { setCheckQuiet } from "@/features/itinerary/check-actions";
import { OBJECTS } from "@/features/pictures/set";
import { OpenBooking } from "./booking-host";
import type { Gap } from "./bookings";

/**
 * The outline of a ticket that isn't there: nights with no bed. A tap
 * anywhere on it opens the add panel for a stay on those nights.
 */
export function NoStayRow({ gap }: { gap: Gap }) {
  const startAdding = useStartAdding();
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      aria-label={`${gap.text}, ${gap.nights}. Add one.`}
      onClick={() =>
        startAdding({ day: gap.day, stayUntil: gap.until ?? undefined })
      }
      className="press flex min-h-15.5 w-full cursor-pointer items-center gap-2 rounded-[17px] border-2 border-dashed border-foreground bg-white/60 py-1.5 pr-2.5 pl-3 text-left backdrop-blur-sm"
    >
      <Image
        src={OBJECTS.stay}
        alt=""
        unoptimized
        className="w-15 shrink-0 object-contain opacity-60 saturate-50"
      />
      <span className="min-w-0 flex-1">
        <span className="block text-[17px] leading-5.5 font-extrabold">
          {gap.text}
        </span>
        <span className="block text-[14.5px] leading-4.75 font-semibold text-foreground/85">
          {gap.nights}
        </span>
      </span>
      <span className="grid size-11 shrink-0 place-items-center rounded-[13px] bg-foreground text-background">
        <Plus className="size-5" strokeWidth={2.6} aria-hidden />
      </span>
    </button>
  );
}

/**
 * A plan that may want a booking, as one quiet line: a tap on it opens
 * what it takes to book it, and "No need" is the end of it.
 */
export function NotBookedRow({
  gap,
  planId,
  spaceKey,
  tripId,
}: {
  gap: Gap;
  planId: string;
  spaceKey: string;
  tripId: string;
}) {
  const [pending, startTransition] = useTransition();
  const noNeed = () =>
    startTransition(async () => {
      const say = (quiet: boolean) =>
        saved(() =>
          Promise.all(
            gap.checks.map((key) =>
              setCheckQuiet(spaceKey, tripId, key, quiet),
            ),
          ),
        );
      if (!(await say(true))) return;
      toast("No booking needed", {
        action: { label: "Undo", onClick: () => say(false) },
      });
    });
  return (
    <div
      className={`flex min-h-8.5 items-stretch rounded-xl border border-white/80 bg-white/65 shadow-sm backdrop-blur-sm ${pending ? "opacity-60" : ""}`}
    >
      <OpenBooking
        id={planId}
        className="as-typed relative min-w-0 flex-1 cursor-pointer rounded-l-xl py-1.5 pl-3.5 text-left text-[14.5px] leading-5 font-bold break-words before:absolute before:-inset-y-1.5 before:inset-x-0"
      >
        {gap.text}
      </OpenBooking>
      <button
        type="button"
        disabled={pending}
        aria-label={`No need: ${gap.text}`}
        onClick={noNeed}
        className="press relative shrink-0 cursor-pointer rounded-r-xl px-3.5 text-[14.5px] font-bold text-foreground/75 before:absolute before:-inset-y-1.5 before:inset-x-0 hover:text-foreground"
      >
        No need
      </button>
    </div>
  );
}
