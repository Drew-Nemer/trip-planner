"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { type ReactNode, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { useKept } from "@/features/navigation/trip-place";
import { useLooks } from "@/features/plan-panel/panel-host";
import type { Activity } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { startLook } from "./start-look";
import { whoseLook } from "./whose-look";

/**
 * From a plan straight to the stage: a tap opens the look worn for it, or
 * starts one for whoever goes. The stage begins with the clothes that suit
 * the plan and offers the looks there already. Going back, or a tap on Trip,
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
  replace = false,
  label,
  className,
  children,
}: {
  plan: Pick<Activity, "id" | "title" | "goers">;
  /** Ids of the looks worn for it. */
  worn: string[];
  /** Whose it will be. Left out, it is worked out: see `whoseLook`. */
  wearer?: string | null;
  /**
   * Takes the place of this step in the browser's history. For inside a
   * panel that closes on Back, which put a step of its own there.
   */
  replace?: boolean;
  /** What it does, read out: "Change the look for Dinner". */
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { spaceKey, tripId } = useParams<{
    spaceKey: string;
    tripId: string;
  }>();
  const router = useRouter();
  const { looks, people } = useLooks();
  const asked = useKept(tripId).who;
  const [pending, startTransition] = useTransition();

  // The one of whoever was on screen last, where several are dressed.
  const outfits = looks.map(({ outfit }) => outfit);
  const own = outfits.find(
    ({ id, person_id }) => worn.includes(id) && person_id === asked,
  );
  const there = own?.id ?? worn[0];
  if (there) {
    return (
      <Link
        href={routes.outfit(spaceKey, tripId, there)}
        replace={replace}
        aria-label={label}
        className={className}
      >
        {children}
      </Link>
    );
  }
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={pending}
      className={cn(className, pending && "animate-pulse")}
      onClick={() => {
        if (pending) return;
        const who =
          wearer === undefined
            ? whoseLook({ plan, people, looks: outfits, worn, asked })
            : wearer;
        startTransition(async () => {
          let started = "";
          const isSaved = await saved(async () => {
            started = await startLook(spaceKey, tripId, plan.id, who);
          });
          if (!isSaved) return;
          const stage = routes.outfit(spaceKey, tripId, started);
          if (replace) router.replace(stage);
          else router.push(stage);
        });
      }}
    >
      {children}
    </button>
  );
}
