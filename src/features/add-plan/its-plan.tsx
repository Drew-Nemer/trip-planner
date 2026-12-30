"use client";

import { Check } from "lucide-react";
import type { Found } from "@/features/confirmations/again";

const LINE =
  "as-typed text-left text-[15px] leading-5 font-bold text-pretty wrap-anywhere";

/**
 * Which plan of hers a booking goes onto. Where the app can't tell, it asks,
 * and until she says yes the booking is a plan of its own.
 */
export function ItsPlan({
  found: { fills, maybe },
  isIt,
  onSay,
}: {
  found: Pick<Found, "fills" | "maybe">;
  /** She said it is the one that was asked about. */
  isIt: boolean;
  onSay: (isIt: boolean) => void;
}) {
  if (fills) {
    return (
      <p className={`${LINE} px-1.5 text-[#0f6b5c]`}>
        Goes on your plan “{fills}”
      </p>
    );
  }
  if (!maybe) return null;
  return (
    <button
      type="button"
      aria-pressed={isIt}
      onClick={() => onSay(!isIt)}
      className={`${LINE} press flex min-h-11 w-full cursor-pointer items-center gap-2 rounded-2xl px-3.5 py-2 ${
        isIt
          ? "bg-[#d8efe8] text-[#0f6b5c]"
          : "border-2 border-dashed border-[#302c7c]/45 text-[#302c7c]"
      }`}
    >
      {isIt && (
        <Check className="size-5 shrink-0" strokeWidth={2.4} aria-hidden />
      )}
      {isIt
        ? `Yes, it goes on “${maybe.title}”`
        : `Is this your “${maybe.title}”? Tap for yes`}
    </button>
  );
}
