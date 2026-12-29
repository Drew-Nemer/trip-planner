"use client";

import { BellOff, X } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import { routes } from "@/lib/routes";
import { keepPhone } from "./actions";
import {
  aboutPhone,
  asData,
  currentSubscription,
  keep,
  readKept,
  timeZoneHere,
} from "./this-phone";
import { useTapped } from "./use-tapped";

/** Telling the server where this phone is once in a while is enough. */
const TELL_AGAIN_MS = 60 * 60 * 1000;

/**
 * Looks after reminders on a phone that has them on, each time the app comes
 * to the front. An iPhone can drop the connection without a word, and a
 * reminder that silently never comes is worse than none, so this says so,
 * once.
 */
export function ReminderKeeper() {
  const { spaceKey } = useParams<{ spaceKey: string }>();
  const [stopped, setStopped] = useState(false);
  useTapped();

  useEffect(() => {
    let current = true;
    const look = async () => {
      if (document.hidden) return;
      const kept = readKept(spaceKey);
      if (!kept.on) return setStopped(false);
      const subscription = await currentSubscription();
      if (!current) return;
      const working =
        subscription !== null && Notification.permission === "granted";
      setStopped(!working && !kept.quiet);
      if (!working) return;
      const { endpoint } = subscription;
      const zone = timeZoneHere();
      const known = endpoint === kept.endpoint && zone === kept.zone;
      if (known && Date.now() - kept.told < TELL_AGAIN_MS) return;
      await keepPhone(spaceKey, asData(subscription), aboutPhone(spaceKey));
      keep(spaceKey, { endpoint, zone, told: Date.now() });
    };
    // With no signal it is asked again the next time the app opens.
    const lookQuietly = () => void look().catch(() => {});
    lookQuietly();
    document.addEventListener("visibilitychange", lookQuietly);
    return () => {
      current = false;
      document.removeEventListener("visibilitychange", lookQuietly);
    };
  }, [spaceKey]);

  if (!stopped) return null;
  const putAway = () => {
    keep(spaceKey, { quiet: true });
    setStopped(false);
  };
  return (
    <div className="flex items-center justify-center gap-1 bg-ink pr-1 pl-4 text-sm font-medium text-white">
      <BellOff className="size-4 shrink-0" aria-hidden />
      <Link
        href={`${routes.profile(spaceKey)}#reminders`}
        className="flex min-h-11 items-center px-1 underline underline-offset-4"
        onClick={() => setStopped(false)}
      >
        Reminders stopped here. See why
      </Link>
      <button
        type="button"
        className="grid size-11 shrink-0 cursor-pointer place-items-center"
        aria-label="Put this message away"
        onClick={putAway}
      >
        <X className="size-4" aria-hidden />
      </button>
    </div>
  );
}
