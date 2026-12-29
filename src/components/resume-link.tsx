"use client";

import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { copyLabel } from "@/features/copies/copy-name";
import { readStored, store } from "@/features/navigation/storage";
import {
  forget,
  type Known,
  ownOf,
  readKnown,
  remember,
} from "@/features/spaces/known";
import { tellWorker } from "@/features/support/underway";
import { routes } from "@/lib/routes";

/** The household last opened on this device, and every one it has opened. */
const LAST = "last-space";
const KNOWN = "known-spaces";
const never = () => () => {};

const useStored = (key: string) =>
  useSyncExternalStore(
    never,
    () => readStored("localStorage", key),
    () => null,
  );

/** The space last opened on this device, or null. */
export const useLastSpace = (): string | null => useStored(LAST);

/** Every household this device has opened, their own ones first. */
export function useKnownSpaces(): Known[] {
  const last = useStored(LAST);
  return readKnown(useStored(KNOWN), last);
}

/**
 * On the start page, the way back into every household opened on this
 * device. With several, each goes by its name.
 */
export function ResumeLinks({ except = [] }: { except?: string[] }) {
  const known = useKnownSpaces().filter(({ key }) => !except.includes(key));
  const alone = known.length === 1 && except.length === 0 && !known[0].invited;
  return known.map(({ key, name }) => (
    <Link key={key} href={routes.space(key)}>
      <span className="as-typed truncate">
        {alone || !name ? "Back to your trips" : name}
      </span>
    </Link>
  ));
}

const stored = () =>
  readKnown(
    readStored("localStorage", KNOWN),
    readStored("localStorage", LAST),
  );
const keep = (known: Known[]) =>
  store("localStorage", KNOWN, JSON.stringify(known));

/**
 * Remembers the open space, so the start page can lead back to it. It joins
 * the ones opened before and never takes their place. An opened copy is not
 * where their trips are, so the app goes on leading to those.
 */
export function RememberSpace({
  spaceKey,
  name,
  invited,
}: {
  spaceKey: string;
  name: string;
  /** Opened by an invite. */
  invited?: boolean;
}) {
  useEffect(() => {
    const known = remember(stored(), { key: spaceKey, name, invited });
    keep(known);
    const isBesideTheirs = copyLabel(name) && ownOf(known)?.key !== spaceKey;
    if (!isBesideTheirs) store("localStorage", LAST, spaceKey);
  }, [spaceKey, name, invited]);
  return null;
}

/** Where the way back into every household is kept on this device. */
export const WAYS_BACK = [LAST, KNOWN];

/** Stops offering these households. The others stay as they are. */
export function forgetSpaces(keys: string[]) {
  const left = keys.reduce(forget, stored());
  keep(left);
  if (keys.includes(readStored("localStorage", LAST) ?? "")) {
    store("localStorage", LAST, left[0]?.key ?? "");
  }
}

/**
 * Stops offering a space whose link no longer opens anything, and throws away
 * the pages of it that were kept here.
 */
export function ForgetSpace({ spaceKey }: { spaceKey: string }) {
  useEffect(() => {
    forgetSpaces([spaceKey]);
    tellWorker({ type: "forget", household: routes.space(spaceKey) });
  }, [spaceKey]);
  return null;
}
