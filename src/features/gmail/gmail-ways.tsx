"use client";

import { Mail } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { useNow } from "@/components/use-now";
import { checkGmail } from "./actions";
import { useChecked } from "./checked";
import { checkedWords } from "./checked-words";

/**
 * "Check my Gmail" where a booking comes up. Whoever draws one of these has
 * made sure that reading Gmail is set up.
 */
type Trip = { spaceKey: string; tripId: string };

const LINE =
  "press flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-2xl px-3.5 py-2 text-left text-[15px]/5 text-[#111114] disabled:cursor-default disabled:opacity-60";
const NAME = "font-extrabold whitespace-nowrap text-[#2c2a7d]";

/** Under the first steps of a trip that has no plans yet. */
export function AlreadyBooked({ spaceKey, tripId }: Trip) {
  return (
    <ActionButton
      action={() => checkGmail(spaceKey, tripId)}
      className={`${LINE} bg-white/85 hover:bg-white/95`}
    >
      <Mail className="size-4.5 shrink-0 text-[#2c2a7d]" aria-hidden />
      <span className="font-semibold">
        Already booked? <span className={NAME}>Check my Gmail</span>
      </span>
    </ActionButton>
  );
}

/** Above the tickets, to look again, with when that was last done under it. */
export function CheckAgain({
  spaceKey,
  tripId,
  className,
}: Trip & { className: string }) {
  const now = useNow();
  const at = useChecked(tripId);
  return (
    <ActionButton
      action={() => checkGmail(spaceKey, tripId, { page: "bookings" })}
      className={`${className} disabled:cursor-default disabled:opacity-60`}
    >
      <Mail className="size-4.5 shrink-0" aria-hidden />
      <span>
        Check my Gmail
        <span className="block text-[13px]/4 font-medium text-[#4a4a55]">
          {now && checkedWords(at, now.today)}
        </span>
      </span>
    </ActionButton>
  );
}

/** The one thing to do on a page with no tickets yet. */
export function CheckFirst({
  spaceKey,
  tripId,
  className,
}: Trip & { className: string }) {
  return (
    <ActionButton
      action={() => checkGmail(spaceKey, tripId, { page: "bookings" })}
      className={`${className} disabled:cursor-default disabled:opacity-60`}
    >
      <Mail className="size-5" aria-hidden /> Check my Gmail
    </ActionButton>
  );
}
