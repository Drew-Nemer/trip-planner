"use client";

import { useEffect, useSyncExternalStore } from "react";
import { localStamp } from "@/components/use-now";
import { readStored, store } from "@/features/navigation/storage";

/** When her Gmail was last looked through for a trip, on this device only. */
const keyOf = (tripId: string) => `gmail-checked:${tripId}`;

/** Lies on the page that shows what a check found. */
export function KeepChecked({ tripId }: { tripId: string }) {
  useEffect(() => store("localStorage", keyOf(tripId), localStamp()), [tripId]);
  return null;
}

/** It only changes on another page, so there is nothing to listen for. */
const subscribe = () => () => {};

export const useChecked = (tripId: string) =>
  useSyncExternalStore(
    subscribe,
    () => readStored("localStorage", keyOf(tripId)),
    () => null,
  );
