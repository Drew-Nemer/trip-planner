"use client";

import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { backToPlan, cameFromPlan } from "@/features/plan-panel/come-back";

const never = () => () => {};

/**
 * The arrow beside the name of one look or one bag. It leads to all of them,
 * unless the look was opened from a plan: then it leads back to that plan, as
 * whoever tapped "Outfit" in there expects.
 */
export function BackArrow({
  href,
  label,
  className,
}: {
  href: string;
  label: string;
  className?: string;
}) {
  const isToPlan = useSyncExternalStore(never, cameFromPlan, () => false);
  return (
    <Link
      href={href}
      onNavigate={(event) => {
        if (backToPlan()) event.preventDefault();
      }}
      aria-label={isToPlan ? "Back to the plan" : label}
      className={className}
    >
      <ArrowLeft className="size-5" aria-hidden />
    </Link>
  );
}
