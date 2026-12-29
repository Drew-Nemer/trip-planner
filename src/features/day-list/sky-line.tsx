import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { PlanImage } from "@/features/photos/own-photos";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import type { PanelView } from "@/features/plan-panel/types";
import { SKY_PILL, SKY_TO_GET } from "./row-style";

/**
 * A moment, straight on the sky with no box: a small picture and a few
 * words. The words take the row's ink, white at night. Tapping it opens the
 * plan it belongs to.
 */
export function SkyLine({
  picture,
  own = false,
  opens,
  view,
  night,
  href,
  tour,
  aside,
  children,
}: {
  picture: StaticImageData;
  /** True when the line is the plan itself, so its own photo may stand here. */
  own?: boolean;
  /** The plan it opens. */
  opens?: string;
  view?: PanelView;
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
        className={`as-typed min-w-0 py-0.5 text-sm leading-[1.125rem] font-bold break-words group-data-frost/row:px-2 ${SKY_PILL}`}
      >
        {children}
      </span>
    </>
  );
  // The line is slim; the finger's target is not.
  const target =
    "press relative flex min-w-0 cursor-pointer items-center gap-2.5 text-left after:absolute after:-inset-y-1.5 after:inset-x-0";
  return (
    <div className="flex min-h-8 items-center gap-2 pl-2.25">
      {href ? (
        <Link href={href} className={`${target} flex-1`}>
          {words}
          {aside}
        </Link>
      ) : opens ? (
        <OpenPlan id={opens} view={view} night={night} className={target}>
          {words}
        </OpenPlan>
      ) : (
        words
      )}
      {!href && aside}
    </div>
  );
}

/** A word that stands out on a line: frosted, so its color reads anywhere. */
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
      className={`as-typed max-w-36 shrink-0 truncate rounded-[0.4375rem] bg-white/86 px-1.75 text-xs leading-5 font-extrabold ${tone === "settled" ? "text-[#094d48]" : SKY_TO_GET}`}
    >
      {children}
    </span>
  );
}
