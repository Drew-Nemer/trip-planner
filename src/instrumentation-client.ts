// Next runs this file in the browser before its own router starts.

import { watchBack } from "@/components/back-closes";
import { watchTaps } from "@/components/double-tap";
import { leaveToastBehind } from "@/components/kit/toast-store";
import { watchSaves } from "@/components/save-requests";
import { wentBack } from "@/features/plan-panel/come-back";
import { announceGoing } from "@/features/support/going";
import { writeAgain } from "@/features/support/write-again";

// First: whatever else writes an address goes through it.
writeAgain(window);
watchBack();
watchTaps();
watchSaves();

/** The router tells of every page it goes to, before it goes. */
export function onRouterTransitionStart(
  url: string,
  way: "push" | "replace" | "traverse",
) {
  const to = new URL(url, window.location.href);
  if (to.pathname !== window.location.pathname) leaveToastBehind();
  if (way === "traverse") wentBack(to.pathname);
  else announceGoing(url, way);
}
