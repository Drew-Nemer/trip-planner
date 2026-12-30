"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import type { CSSProperties, ReactNode } from "react";
import { useKept } from "@/features/navigation/trip-place";
import { leavePlan } from "@/features/plan-panel/come-back";
import type { Activity } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { useLooks, usePickLook } from "./pick-look/looks-here";
import { looksFor, withClothes } from "./pick-look/whose";
import { useStartLook } from "./use-start-look";
import { whoseLook } from "./whose-look";

/**
 * From a plan to what is worn for it. A tap opens that look on the stage. With
 * nothing chosen yet, it shows the looks whoever goes has already, to pick one
 * for it ("Pick a look"), and without any it starts one on the stage right
 * away. The stage begins with the clothes that suit the plan. Going back
 * returns to the plan.
 *
 *     <ToLook plan={plan} worn={worn} label={`Add a look for ${plan.title}`}>
 *       + Look
 *     </ToLook>
 */
export function ToLook({
  plan,
  worn,
  wearer,
  isNew = false,
  replace = false,
  label,
  className,
  style,
  children,
}: {
  plan: Pick<Activity, "id" | "title" | "goers">;
  /** Ids of the looks worn for it. */
  worn: string[];
  /** Whose it will be. Left out, it is worked out: see `whoseLook`. */
  wearer?: string | null;
  /** Always starts a new one: it stands beside the looks there already. */
  isNew?: boolean;
  /**
   * Takes the place of this step in the browser's history. For inside the
   * opened plan, which closes on Back and put a step of its own there. Back
   * from the stage opens that plan again.
   */
  replace?: boolean;
  /** What it does, read out: "Change the look for Dinner". */
  label: string;
  className?: string;
  style?: CSSProperties;
  children: ReactNode;
}) {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId: string;
  }>();
  const { looks, people } = useLooks();
  const pickLook = usePickLook();
  const asked = useKept(tripId).who;
  const { pending, start } = useStartLook({ replace });

  // One with nothing on was only started, so nothing is chosen yet.
  const chosen = withClothes(worn, looks);
  // The one of whoever was on screen last, where several are dressed.
  const outfits = looks.map(({ outfit }) => outfit);
  const own = outfits.find(
    ({ id, person_id }) => chosen.includes(id) && person_id === asked,
  );
  const there = own?.id ?? chosen[0];
  if (there) {
    return (
      <Link
        href={routes.outfit(spaceKey, tripId, there)}
        replace={replace}
        onNavigate={() => replace && leavePlan(plan.id)}
        data-look-for={plan.id}
        aria-label={label}
        // On a plan that a mouse carries, the browser would drag the link.
        draggable={false}
        className={className}
        style={style}
      >
        {children}
      </Link>
    );
  }
  const started = outfits.find(({ id }) => worn.includes(id));
  const who =
    wearer !== undefined
      ? wearer
      : started
        ? started.person_id
        : whoseLook({ plan, people, looks: outfits, worn, asked });
  const canPick =
    !isNew && pickLook !== null && looksFor(who, looks, people).length > 0;
  return (
    <button
      type="button"
      data-look-for={plan.id}
      aria-haspopup={canPick ? "dialog" : undefined}
      aria-label={label}
      aria-busy={pending}
      className={cn(className, pending && "animate-pulse")}
      style={style}
      onClick={() => {
        if (replace) leavePlan(plan.id);
        if (canPick) pickLook({ planId: plan.id, worn: chosen, who, replace });
        else start(plan.id, who);
      }}
    >
      {children}
    </button>
  );
}
