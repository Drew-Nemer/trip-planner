"use client";

import { ActionButton } from "@/components/action-button";
import { forgetTrips, sendWhatWaits } from "@/features/offline/forget";
import { signOut } from "./actions";
import { SIGNED_OUT } from "./sign-in";

/**
 * Signs out on this phone and clears away what it kept of the trips, so the
 * next person to hold it finds nothing. `spaces` are the keys of the
 * households saved to the account.
 */
export function SignOut({ spaces }: { spaces: string[] }) {
  return (
    <ActionButton
      action={async () => {
        await sendWhatWaits();
        await signOut();
        await forgetTrips(spaces);
        // Loaded afresh, or the pages seen before would still be in memory.
        window.location.replace(`/?${SIGNED_OUT}`);
        // The button stays as it is until that page is there.
        await new Promise(() => {});
      }}
      className="min-h-11 cursor-pointer font-bold underline underline-offset-4"
    >
      Sign out
    </ActionButton>
  );
}
