// Next runs this file in the browser before its own router starts.

import { watchBack } from "@/components/back-closes";
import { announceGoing } from "@/features/support/going";

watchBack();

/** Next calls this when a link or the app itself starts to open a page. */
export function onRouterTransitionStart(
  url: string,
  way: "push" | "replace" | "traverse",
) {
  if (way !== "traverse") announceGoing(url, way);
}
