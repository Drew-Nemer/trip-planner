"use client";

import { useSyncExternalStore } from "react";
import { SendButton } from "./kit/motion";

const never = () => () => {};

/**
 * One button that hands words over: through the phone's own share sheet, or
 * copied where a device has none. It says which of the two it will do.
 */
export function SendOrCopy({
  what,
  words,
}: {
  /** What is sent, in the button's own words: "the link". */
  what: string;
  /** Asked for when it is pressed, as only the browser knows its address. */
  words: () => string;
}) {
  const shares = useSyncExternalStore(
    never,
    () => "share" in navigator,
    () => true,
  );
  const look = "btn min-h-12 w-full text-base font-bold";
  return (
    <SendButton
      // Starts over when it learns what this device can do.
      key={String(shares)}
      className={`${look} btn-primary`}
      sentClassName={`${look} btn-brand`}
      label={shares ? `Send ${what}` : `Copy ${what}`}
      sendingLabel={shares ? "Sending" : "Copying"}
      sentLabel={shares ? "Sent" : "Copied"}
      onSend={async () => {
        if (!shares) {
          await navigator.clipboard.writeText(words());
          return true;
        }
        // Closing the share sheet without sending is not a failure, but it is
        // not "Sent" either.
        return navigator.share({ text: words() }).then(
          () => true,
          () => false,
        );
      }}
    />
  );
}
