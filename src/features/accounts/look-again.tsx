"use client";

import { useEffect } from "react";

/** How long the other of two requests for a page gets to finish. */
const MOMENT_MS = 1000;

/** Goes on to `at` in a moment, without a step back to this page. */
export function LookAgain({ at }: { at: string }) {
  useEffect(() => {
    const soon = setTimeout(() => window.location.replace(at), MOMENT_MS);
    return () => clearTimeout(soon);
  }, [at]);
  return null;
}
