"use client";

import { useParams, usePathname, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { checkConnection, useConnected } from "@/components/connection";
import { OBJECTS } from "@/features/pictures/set";
import { routes } from "@/lib/routes";
import lodge from "./pictures/lodge-evening.webp";
import { keptAs, savedHref, savedTime, useSavedAt } from "./saved-copy";
import { ScenePage } from "./scene-page";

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
}: {
  error: unknown;
  retry: () => void;
}) {
  const online = useConnected();
  const pathname = usePathname();
  const { spaceKey, tripId } = useParams<{
    spaceKey?: string;
    tripId?: string;
  }>();
  const kept = keptAs(pathname, useSearchParams());
  const saved = useSavedAt(kept);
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
        ? { href: routes.space(spaceKey), label: "All your trips" }
        : null
    : { href: "/", label: "Go to the start page" };

  return (
    <ScenePage
      light={online ? "day" : "evening"}
      object={online ? OBJECTS.travel : lodge}
      title={online ? "This page didn’t load" : "No signal"}
      actions={
        <>
          <button
            type="button"
            className="btn btn-primary"
            disabled={trying === "now"}
            onClick={async () => {
              setTrying("now");
              if (!(await attempt())) setTrying("failed");
            }}
          >
            {trying === "now" ? "Trying…" : "Try again"}
          </button>
          {saved && (
            <a href={savedHref(kept)} className="btn btn-quiet">
              Open the copy saved {savedTime(saved)}
            </a>
          )}
          {home && (
            <a href={home.href} className="btn btn-quiet">
              {home.label}
            </a>
          )}
        </>
      }
    >
      <p>
        {online
          ? "Your trip is safe. This is usually over in a minute, and the page keeps trying by itself."
          : "Your trip is safe. This page opens by itself once you’re connected again."}
      </p>
      <output className="mt-1 block font-semibold text-foreground empty:hidden">
        {trying === "failed" && "Not yet. It keeps trying."}
      </output>
    </ScenePage>
  );
}
