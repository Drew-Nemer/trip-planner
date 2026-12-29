import Image from "next/image";
import { ActionButton } from "@/components/action-button";
import { ticket } from "@/features/support/objects";
import { checkGmail } from "./actions";
import { gmailClient } from "./google";

/**
 * In the add panel: have the app look through her Gmail for bookings instead
 * of typing or pasting them. Shows nothing until reading Gmail is set up.
 */
export function CheckGmail({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  if (!gmailClient()) return null;
  return (
    <ActionButton
      action={checkGmail.bind(null, spaceKey, tripId)}
      className="press flex w-full shrink-0 cursor-pointer items-center gap-2.5 rounded-[1.1875rem] bg-card p-2 pr-3.5 text-left hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-default disabled:opacity-60"
    >
      <Image
        src={ticket}
        alt=""
        unoptimized
        className="size-11 shrink-0 object-contain"
      />
      <span className="min-w-0">
        <span className="block font-bold">Check my Gmail</span>
        <span className="as-typed block text-sm leading-4.5 font-medium text-muted-foreground">
          Finds this trip’s booking emails. You look before anything is added,
          and the emails aren’t kept.
        </span>
      </span>
    </ActionButton>
  );
}
