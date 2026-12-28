"use client";

import { type ReactNode, useState } from "react";

/**
 * Keeps the typing box in place after the first plan is added, so a second
 * and a third can follow without reaching for anything.
 */
export function KeepBox({
  wanted,
  children,
}: {
  /** Whether the page asks for it: a day on its own, or nothing planned. */
  wanted: boolean;
  children: ReactNode;
}) {
  const [shown] = useState(wanted);
  return shown || wanted ? children : null;
}
