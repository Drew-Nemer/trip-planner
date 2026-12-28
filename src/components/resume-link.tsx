"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";
import { useEffect, useSyncExternalStore } from "react";
import { routes } from "@/lib/routes";

const STORAGE_KEY = "last-space";
const subscribe = () => () => {};

/** On the landing page, a way back into the space last opened on this device. */
export function ResumeLink() {
  const spaceKey = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(STORAGE_KEY),
    () => null,
  );
  if (!spaceKey) return null;
  return (
    <Link
      href={routes.space(spaceKey)}
      className="card flex items-center justify-between gap-3 p-4 font-medium hover:border-pine/40"
    >
      Back to your trips
      <ArrowRight className="size-5 text-pine" />
    </Link>
  );
}

/** Remembers the open space so the landing page can link back to it. */
export function RememberSpace({ spaceKey }: { spaceKey: string }) {
  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, spaceKey);
  }, [spaceKey]);
  return null;
}
