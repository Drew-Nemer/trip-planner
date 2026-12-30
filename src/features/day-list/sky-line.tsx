import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PlanImage } from "@/features/photos/own-photos";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import { SKY_OVER, SKY_SOFT, SKY_TO_GET } from "./row-style";

/**
 * One line on the day's sheet: a small picture and a few words. What only
 * helps with a plan, such as leaving for it, is softer than the plans are.
 * Tapping it opens the plan it belongs to.
 */
export function SkyLine({
  picture,
  own = false,
  isPlan = false,
  opens,
  night,
  href,
  tour,
  aside,
  children,
}: {
  picture: StaticImageData;
  /** True when the line is the plan itself, so its own photo may stand here. */
  own?: boolean;
  /** True for a plan that is only a moment, such as checking out. */
  isPlan?: boolean;
  /** The plan it opens. */
  opens?: string;
  /** For a stay: the night its way there is shown for. */
  night?: string;
  /** The page it goes to, when that is of more use than the plan. */
  href?: string;
  /** The guide's name for it. */
  tour?: string;
  /** A tag or a way on, after the words. */
  aside?: ReactNode;
  children: ReactNode;
}) {
  const words = (
    <>
      {own && opens ? (
        <PlanImage
          planId={opens}
          drawing={picture}
          className="mx-1.25 size-7.5 shrink-0"
        />
      ) : (
        <Image
          src={picture}
          alt=""
          unoptimized
          className="mx-1.25 size-7.5 shrink-0 object-contain"
        />
      )}
      <span
        data-tour={tour}
        className={`as-typed min-w-0 py-0.5 text-sm leading-[1.125rem] break-words ${isPlan ? `font-bold ${SKY_OVER}` : `font-medium ${SKY_SOFT}`}`}
      >
        {children}
      </span>
    </>
  );
  // The line is slim; the finger's target is not.
  const target =
    "press relative flex min-w-0 cursor-pointer items-center gap-2.5 text-left after:absolute after:-inset-y-1.5 after:inset-x-0";
  return (
    <div className="flex min-h-9 items-center gap-2 pl-2.25">
      {href ? (
        <Link href={href} className={`${target} flex-1`}>
          {words}
          {aside}
        </Link>
      ) : opens ? (
        <OpenPlan id={opens} night={night} className={target}>
          {words}
        </OpenPlan>
      ) : (
        words
      )}
      {!href && aside}
    </div>
  );
}

/** A word that stands out on a line. */
export function LineTag({
  tone,
  children,
}: {
  /** Teal is settled. Still to do turns red in the last week. */
  tone: "settled" | "to-do";
  children: ReactNode;
}) {
  return (
    <span
      className={`as-typed max-w-36 shrink-0 truncate text-xs leading-4.75 font-extrabold ${tone === "settled" ? "rounded-[0.4375rem] bg-[#0f766e]/13 px-1.75 text-[#094d48]" : SKY_TO_GET}`}
    >
      {children}
    </span>
  );
}
