"use client";

import { useSyncExternalStore } from "react";
import { CopyButton } from "@/components/copy-button";
import { SendButton } from "@/components/kit/motion";
import { routes } from "@/lib/routes";

const never = () => () => {};

/**
 * Sends the invite the way the phone sends anything else: its own share
 * sheet, with the message written. Where there is none, the message is
 * copied, and the button says so.
 */
export function SendLink({
  spaceKey,
  tripId,
  tripName,
}: {
  spaceKey: string;
  tripId: string;
  tripName: string;
}) {
  const shares = useSyncExternalStore(
    never,
    () => "share" in navigator,
    () => true,
  );
  const link = () => window.location.origin + routes.join(spaceKey, tripId);

  async function send() {
    const url = link();
    const text = `Here’s our trip: ${tripName}. Tap your name and you’re in.`;
    if (shares) await navigator.share({ title: tripName, text, url });
    else await navigator.clipboard.writeText(`${text} ${url}`);
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <SendButton
        // Starts over when it learns what this device can do.
        key={String(shares)}
        label={shares ? "Send the link" : "Copy the invite"}
        sendingLabel={shares ? "Sending" : "Copying"}
        sentLabel={shares ? "Sent" : "Copied, now paste it"}
        onSend={send}
      />
      <CopyButton label="Copy only the link" text={link} className="tool" />
    </div>
  );
}
