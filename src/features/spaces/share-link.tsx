"use client";

import { CopyButton } from "@/components/copy-button";
import { routes } from "@/lib/routes";

/** Copies this space's private link, the only thing needed to join it. */
export function ShareLink({ spaceKey }: { spaceKey: string }) {
  return (
    <CopyButton
      label="Copy invite link"
      text={() => window.location.origin + routes.space(spaceKey)}
    />
  );
}
