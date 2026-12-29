"use client";

import { SendOrCopy } from "@/components/send-or-copy";
import { routes } from "@/lib/routes";

/** Hands over this space's private link, the only thing needed to join it. */
export function ShareLink({ spaceKey }: { spaceKey: string }) {
  return (
    <SendOrCopy
      what="the link"
      words={() => window.location.origin + routes.space(spaceKey)}
    />
  );
}
