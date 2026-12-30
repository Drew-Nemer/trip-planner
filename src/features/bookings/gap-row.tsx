"use client";

import { Plus } from "lucide-react";
import { type ReactNode, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { useStartAdding } from "@/features/add-plan/adding";
import { setCheckQuiet } from "@/features/itinerary/check-actions";
import { skipStep } from "@/features/next-step/skipped";
import { OpenBooking } from "./booking-host";
import type { Gap } from "./bookings";

/** The line itself, but for "No need". A finger just beside it counts too. */
const OPENS =
  "press relative flex min-w-0 flex-1 cursor-pointer items-center gap-2.25 rounded-[15px] py-3 pr-2 pl-3 text-left outline-offset-3 before:absolute before:-inset-y-1 before:inset-x-0";

/** Dashed, like everything that isn't there yet, with "No need" at its end. */
function Space({
  text,
  pending,
  onNoNeed,
  children,
}: {
  text: string;
  pending?: boolean;
  /** Left out where it is needed for certain. */
  onNoNeed?: () => void;
  children: ReactNode;
}) {
  return (
    <div
      className={`flex min-h-12.5 items-stretch rounded-[17px] border-[1.75px] border-dashed border-[#7d5f45] bg-[#fdf6e6]/80 ${pending ? "opacity-60" : ""}`}
    >
      {children}
      {onNoNeed && (
        <button
          type="button"
          disabled={pending}
          aria-label={`No need: ${text}`}
          onClick={onNoNeed}
          className="press relative shrink-0 cursor-pointer rounded-[15px] pr-4 pl-3 text-sm font-semibold text-[#4a4a55] before:absolute before:-inset-y-1 before:inset-x-0 hover:text-foreground"
        >
          No need
        </button>
      )}
    </div>
  );
}

function Says({ gap: { text, nights } }: { gap: Gap }) {
  return (
    <>
      <Plus
        className="size-5 shrink-0 text-[#302c7c]"
        strokeWidth={2.6}
        aria-hidden
      />
      <span className="as-typed min-w-0 text-base leading-5 font-extrabold break-words">
        {text}
        {nights && (
          <span className="block text-sm leading-4.5 font-semibold text-[#4a4a55]">
            {nights}
          </span>
        )}
      </span>
    </>
  );
}

/** What a trip has no plan for yet. A tap opens the add panel for it. */
export function NoPlanRow({
  gap,
  tripId,
  canSkip,
}: {
  gap: Gap;
  tripId: string;
  /** Whether it can be put away here: a way there that needs no ticket. */
  canSkip: boolean;
}) {
  const startAdding = useStartAdding();
  return (
    <Space
      text={gap.text}
      onNoNeed={
        canSkip
          ? () => {
              const undo = skipStep(tripId, gap.key);
              toast("No booking needed", {
                action: { label: "Undo", onClick: undo },
              });
            }
          : undefined
      }
    >
      <button
        type="button"
        aria-haspopup="dialog"
        onClick={() => startAdding(gap.start ?? undefined)}
        className={OPENS}
      >
        <Says gap={gap} />
      </button>
    </Space>
  );
}

/**
 * A plan that may want a booking: a tap on it opens the plan, and "No need"
 * is the end of it, here and wherever else it is marked.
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
    <Space text={gap.text} pending={pending} onNoNeed={noNeed}>
      <OpenBooking id={planId} className={OPENS}>
        <Says gap={gap} />
      </OpenBooking>
    </Space>
  );
}
