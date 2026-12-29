"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** From this width there is room for the shelves, the stage and the closet. */
const WIDE = "(min-width: 80rem)";

/**
 * Goes on to a look when the screen has room to show it beside the shelves.
 * The server does not know the width, so the browser does this. It draws
 * nothing.
 */
export function OpenOnWide({ href }: { href: string }) {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia(WIDE).matches) router.replace(href);
  }, [href, router]);
  return null;
}
