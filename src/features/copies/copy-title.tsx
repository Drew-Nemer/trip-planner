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
    <h1 className="truncate font-display text-xl leading-6 italic">{label}</h1>
  );
  if (!own || own.key === spaceKey) {
    return <div className="min-w-0 flex-1">{title}</div>;
  }
  return (
    <Link href={routes.space(own.key)} className="min-w-0 flex-1">
      {title}
      <span className="block text-sm leading-5 underline underline-offset-2">
        Back to your trips
      </span>
    </Link>
  );
}
