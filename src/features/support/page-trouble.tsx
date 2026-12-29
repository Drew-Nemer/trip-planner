"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkConnection, useConnected } from "@/components/connection";
import { routes } from "@/lib/routes";
import { lodge, signpost } from "./objects";
import { keptAs, savedHref, savedTime, useSavedAt } from "./saved-copy";
import { SCENE_BUTTON, SCENE_QUIET, ScenePage } from "./scene-page";
import { useSeenTrip } from "./seen-trip";

/** How often it tries again by itself while somebody is looking. */
const AGAIN_MS = 10_000;

/**
 * Whether the page would come out whole now. `retry` alone can't tell: when
 * the page fails again it leaves the gray outline up for a good ten seconds.
 * A page that fails halfway has already answered "OK", so its text decides.
 */
async function wouldLoad(): Promise<boolean> {
  try {
    const reply = await fetch(location.href, {
      cache: "no-store",
      headers: { Accept: "text/html" },
      signal: AbortSignal.timeout(AGAIN_MS),
    });
    return reply.ok && !/:E\{\\"digest\\":\\"\d/.test(await reply.text());
  } catch {
    return false;
  }
}

/**
 * What a page shows when it could not be put together, most often because the
 * connection or the database was away for a moment. It keeps trying by
 * itself, and offers the copy saved on this device, so a short outage never
 * stands between her and the plan for today.
 */
export function PageTrouble({
  error,
  retry,
  framed = false,
}: {
  error: unknown;
  retry: () => void;
  /** The trip's menu is still on screen, so no other way back is needed. */
  framed?: boolean;
}) {
  const online = useConnected();
  const pathname = usePathname();
  const { spaceKey, tripId } = useParams<{
    spaceKey?: string;
    tripId?: string;
  }>();
  const kept = keptAs(pathname, useSearchParams());
  const saved = useSavedAt(kept);
  const seen = useSeenTrip(tripId);
  const [trying, setTrying] = useState<"no" | "now" | "failed">("no");
  // The timer must call the newest one without starting over each time.
  const newest = useRef(retry);
  useEffect(() => {
    newest.current = retry;
  });
  const attempt = useCallback(async () => {
    const loads = await wouldLoad();
    if (loads) newest.current();
    else void checkConnection();
    return loads;
  }, []);

  useEffect(() => {
    // The night has to be here before it is needed.
    for (const src of [lodge.src, "/offline/night.webp"]) new Image().src = src;
    console.error(error);
    void checkConnection();
  }, [error]);

  useEffect(() => {
    const quietly = () => {
      if (document.visibilityState === "visible") void attempt();
    };
    const timer = setInterval(quietly, AGAIN_MS);
    window.addEventListener("online", quietly);
    document.addEventListener("visibilitychange", quietly);
    return () => {
      clearInterval(timer);
      window.removeEventListener("online", quietly);
      document.removeEventListener("visibilitychange", quietly);
    };
  }, [attempt]);

  // Full page loads on purpose: whatever went wrong here starts clean there.
  const home = spaceKey
    ? tripId && pathname !== routes.trip(spaceKey, tripId)
      ? { href: routes.trip(spaceKey, tripId), label: "Go to the trip" }
      : pathname !== routes.space(spaceKey)
        ? { href: routes.space(spaceKey), label: "Your trips" }
        : null
    : { href: "/", label: "Start page" };

  // Online, trying again is what helps. With no signal it is the copy on
  // this device, and the page comes back by itself.
  const savedFirst = !online && saved;
  const again = (
    <button
      type="button"
      className={savedFirst ? SCENE_QUIET : SCENE_BUTTON}
      disabled={trying === "now"}
      onClick={async () => {
        setTrying("now");
        if (!(await attempt())) setTrying("failed");
      }}
    >
      {trying === "now" ? "Trying…" : "Try again"}
    </button>
  );
  const copy = saved && (
    <a
      href={savedHref(kept)}
      className={savedFirst ? SCENE_BUTTON : SCENE_QUIET}
    >
      Open the copy from {savedTime(saved)}
    </a>
  );
  return (
    <ScenePage
      scene={seen?.scene}
      night={!online}
      objects={[
        online
          ? { picture: signpost, width: 250 }
          : { picture: lodge, width: 276 },
      ]}
      strip={framed ? seen?.name : undefined}
      title={online ? "That didn’t work" : "No signal"}
      actions={
        <>
          {savedFirst ? copy : again}
          {savedFirst ? again : copy}
          {!saved && !framed && home && (
            <a href={home.href} className={SCENE_QUIET}>
              {home.label}
            </a>
          )}
        </>
      }
    >
      {/* The page says it all, so the line about no signal leaves (globals.css). */}
      <output data-no-signal={!online || undefined}>
        {trying === "failed"
          ? "Not yet. The page keeps trying by itself."
          : online || saved
            ? "Nothing you saved is lost."
            : "This page isn’t saved here yet. It opens once you’re connected."}
      </output>
    </ScenePage>
  );
}
