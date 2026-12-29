"use client";

import { useSyncExternalStore } from "react";
import { SendButton } from "@/components/kit/motion";
import { SCENE_BUTTON } from "@/features/first-look/scene-page";
import { routes } from "@/lib/routes";
import type { InviteFrom } from "./guest";

const never = () => () => {};

/** The longest name that fits on the button of a small phone. */
const FITS = 14;

/**
 * Sends the invite the way the phone sends anything else: its own share
 * sheet, with the message written. Where there is none, the message is
 * copied, and the button says so.
 */
export function SendLink({
  spaceKey,
  trip,
  from,
  guest,
  mayGo,
}: {
  spaceKey: string;
  trip: { id: string; name: string };
  from: InviteFrom;
  /** Whom it is for, when that is known. */
  guest?: string;
  /** Asked when it is pressed. No means something is missing first. */
  mayGo: () => boolean;
}) {
  const shares = useSyncExternalStore(
    never,
    () => "share" in navigator,
    () => true,
  );
  const name = guest && guest.length <= FITS ? guest : null;

  async function send() {
    if (!mayGo()) return false;
    const url = window.location.origin + routes.join(spaceKey, trip.id, from);
    const text = `Here’s our trip: ${trip.name}. Tap your name and you’re in.`;
    if (shares) await navigator.share({ title: trip.name, text, url });
    else await navigator.clipboard.writeText(`${text} ${url}`);
    return true;
  }

  const sends = name ? `Send ${name} the link` : "Send the link";
  const copies = name ? `Copy ${name}’s invite` : "Copy the invite";
  return (
    <SendButton
      // Starts over when it learns what this device can do.
      key={String(shares)}
      className={SCENE_BUTTON}
      sentClassName={SCENE_BUTTON}
      label={shares ? sends : copies}
      sendingLabel={shares ? "Sending" : "Copying"}
      sentLabel={shares ? "Sent" : "Copied, now paste it"}
      onSend={send}
    />
  );
}
