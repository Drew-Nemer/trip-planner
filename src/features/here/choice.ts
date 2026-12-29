"use client";

import { useSyncExternalStore } from "react";
import { readStored, store } from "@/features/navigation/storage";

/**
 * Whether this phone may tell the app where it is. Null for as long as nobody
 * chose, which counts as off. Signing out forgets it.
 */
export type Choice = "on" | "off" | null;

const KEY = "location";

const listeners = new Set<() => void>();
function subscribe(changed: () => void) {
  listeners.add(changed);
  // Another window of the app was asked.
  window.addEventListener("storage", changed);
  return () => {
    listeners.delete(changed);
    window.removeEventListener("storage", changed);
  };
}

function read(): Choice {
  const kept = readStored("localStorage", KEY);
  return kept === "on" || kept === "off" ? kept : null;
}

export function choose(choice: Choice) {
  store("localStorage", KEY, choice ?? "");
  for (const listener of listeners) listener();
}

/** Off until the page is awake: the server can't know. */
export const useChoice = (): Choice =>
  useSyncExternalStore(subscribe, read, () => "off" as const);

/** Whether to offer it: nobody chose yet, and this phone knows where it is. */
export const useCanOffer = () =>
  useChoice() === null && "geolocation" in navigator;

/** The code for "not allowed", which is a no from the phone or its owner. */
export const REFUSED = 1;

/**
 * Turns it on, from a button only: this is what makes the phone ask. Says
 * whether it was allowed. An iPhone may never answer, so nothing should wait
 * for this with the page blocked.
 */
export function turnOn(): Promise<boolean> {
  return new Promise((answer) => {
    const settle = (allowed: boolean) => {
      choose(allowed ? "on" : "off");
      answer(allowed);
    };
    if (!("geolocation" in navigator)) return settle(false);
    navigator.geolocation.getCurrentPosition(
      () => settle(true),
      // No signal down here is no refusal.
      ({ code }) => settle(code !== REFUSED),
      { enableHighAccuracy: false, maximumAge: 600_000, timeout: 10_000 },
    );
  });
}

export const REFUSED_WORDS =
  "Your phone didn’t allow it. You can change that in its settings, under Location.";
