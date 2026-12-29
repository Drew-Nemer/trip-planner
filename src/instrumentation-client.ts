// Next runs this file in the browser before its own router starts.

import { watchBack } from "@/components/back-closes";
import { leaveToastBehind } from "@/components/kit/toast-store";

watchBack();

/** The router tells of every page it goes to, before it goes. */
export function onRouterTransitionStart(url: string) {
  const to = new URL(url, window.location.href);
  if (to.pathname !== window.location.pathname) leaveToastBehind();
}
