"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { routes } from "@/lib/routes";
import { startLook } from "./actions";
import { type Dressable, LookChips, type Named, WhoChip } from "./other-chips";
import type { Way } from "./way";

type Choice = {
  day?: string;
  /** Null for a look with no plan. */
  plan?: string | null;
  who?: string | null;
};

/** A look starts with what it is for; the rest is dressing the figure. */
export function useLookWay({
  spaceKey,
  tripId,
  text,
  days,
  near,
  plans,
  people,
  who: whose,
}: {
  spaceKey: string;
  tripId: string;
  text: string;
  days: string[];
  near: string;
  plans: Dressable[];
  people: Named[];
  /** Whose looks were last looked at. */
  who: string | null;
}): Way {
  const router = useRouter();
  const [picked, setPicked] = useState<Choice>({});
  const day = picked.day ?? near;
  const that = plans.filter((plan) => plan.day === day);
  // What has nothing to wear yet is what is usually meant.
  const plan =
    picked.plan === undefined
      ? (that.find(({ dressed }) => !dressed)?.id ?? null)
      : picked.plan;
  const who =
    picked.who === undefined ? (whose ?? people[0]?.id ?? null) : picked.who;
  return {
    label: "An outfit",
    example: "Name it, or don’t",
    button: "Dress it",
    needsNoWords: true,
    chips: (
      <>
        <LookChips
          day={day}
          days={days}
          plan={plan}
          plans={that}
          onDay={(next) => setPicked({ who: picked.who, day: next })}
          onPlan={(next) => setPicked({ ...picked, plan: next })}
        />
        {people.length > 1 && (
          <WhoChip
            people={people}
            who={who}
            nobody="Nobody yet"
            onPick={(next) => setPicked({ ...picked, who: next })}
          />
        )}
      </>
    ),
    save: async () => {
      const look = await startLook(
        spaceKey,
        tripId,
        plan ? { plan } : { day },
        who,
        text.trim(),
      );
      router.push(routes.outfit(spaceKey, tripId, look));
      return null;
    },
    clear: () => {
      setPicked({});
      return () => setPicked(picked);
    },
  };
}
