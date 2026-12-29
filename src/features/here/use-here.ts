"use client";

import { useEffect, useState } from "react";
import { choose, REFUSED, useChoice } from "./choice";
import { type Fix, fixOf, isNews } from "./fix";

/**
 * Where this phone is, or null: for everyone who hasn't turned it on, while
 * the app is not in view, and for as long as the page has no use for it. Only
 * then does the phone look at all.
 */
export function useHere(isWanted: boolean): Fix | null {
  const [here, setHere] = useState<Fix | null>(null);
  const isOn = useChoice() === "on" && isWanted;

  useEffect(() => {
    if (!isOn || !("geolocation" in navigator)) return;
    const { geolocation } = navigator;
    let watch: number | undefined;
    const stop = () => {
      if (watch !== undefined) geolocation.clearWatch(watch);
      watch = undefined;
      setHere(null);
    };
    const look = () => {
      if (document.hidden) return stop();
      watch ??= geolocation.watchPosition(
        ({ coords }) => {
          const next = fixOf(coords);
          setHere((before) => (isNews(before, next) ? next : before));
        },
        // Refused later on: then it is off, and the phone never asks again.
        ({ code }) => {
          if (code === REFUSED) choose("off");
        },
        // To the nearest building is enough, and spares the battery.
        { enableHighAccuracy: false, maximumAge: 60_000 },
      );
    };
    look();
    document.addEventListener("visibilitychange", look);
    return () => {
      document.removeEventListener("visibilitychange", look);
      stop();
    };
  }, [isOn]);

  return here;
}
