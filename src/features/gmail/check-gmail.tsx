import { Mail } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { checkGmail } from "./actions";
import { gmailClient } from "./google";

/**
 * Beside pasting a confirmation: have the app look through her Gmail for
 * bookings instead. Shows nothing until reading Gmail is set up.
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
    <div className="mt-6 border-t border-line pt-5">
      <h3 className="font-medium">Or let the app find them</h3>
      <p className="mt-1 text-sm text-muted-foreground">
        It looks through your Gmail for booking emails on this trip’s days and
        shows what it found before adding anything. Google asks you first, each
        time, and nothing from your mail is kept.
      </p>
      <ActionButton
        action={checkGmail.bind(null, spaceKey, tripId)}
        className="btn btn-quiet mt-3"
      >
        <Mail className="size-4" aria-hidden /> Check my Gmail
      </ActionButton>
    </div>
  );
}
