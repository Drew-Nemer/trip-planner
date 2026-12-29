import { announceGoing } from "@/features/support/going";

/** Next calls this when a link or the app itself starts to open a page. */
export function onRouterTransitionStart(
  url: string,
  way: "push" | "replace" | "traverse",
) {
  if (way !== "traverse") announceGoing(url, way);
}
