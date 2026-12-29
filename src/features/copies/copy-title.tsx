"use client";

import Link from "next/link";
import { useKnownSpaces } from "@/components/resume-link";
import { ownOf } from "@/features/spaces/known";
import { routes } from "@/lib/routes";

/**
 * Stands where the list of trips says "Your trips" when it is an opened copy.
 * A copy looks like the real thing, so it says what it is and leads back.
 */
export function CopyTitle({
  spaceKey,
  label,
}: {
  spaceKey: string;
  label: string;
}) {
  const own = ownOf(useKnownSpaces());
  const title = (
    <h1 className="truncate font-display text-[1.0625rem] leading-6 italic min-[420px]:text-xl">
      {/* The smallest phones have room for the first word. */}
      <span className="max-[359px]:hidden">{label}</span>
      <span className="min-[360px]:hidden">Copy</span>
    </h1>
  );
  if (!own || own.key === spaceKey) {
    return <div className="min-w-0 flex-1">{title}</div>;
  }
  return (
    <Link href={routes.space(own.key)} className="min-w-0 flex-1">
      {title}
      <span className="block text-sm leading-5 underline underline-offset-2">
        <span className="max-[359px]:hidden">Back to your trips</span>
        <span className="min-[360px]:hidden">Your trips</span>
      </span>
    </Link>
  );
}
