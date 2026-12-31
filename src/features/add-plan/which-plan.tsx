"use client";

import Image from "next/image";
import { isStay } from "@/features/itinerary/slots";
import key from "@/features/pictures/objects/key.webp";
import { planObject } from "@/features/plan-panel/track";
import type { Activity } from "@/lib/database.types";
import styles from "./add-panel.module.css";
import { BackHeading } from "./back-heading";
import { dayWords } from "./plan-chips";
import { daysToChange, nameOnDay, timeOfPlan } from "./to-change";

/** The plans of the trip, to tap the one that is to change. */
export function WhichPlan({
  plans,
  days,
  today,
  onPick,
  onBack,
}: {
  plans: Activity[];
  days: string[];
  today: string;
  onPick: (planId: string) => void;
  onBack: () => void;
}) {
  return (
    <>
      <BackHeading takesFocus onBack={onBack}>
        Which plan?
      </BackHeading>
      <div className={`${styles.list} -mt-1.5`}>
        {daysToChange(plans, today).map(({ day, plans }) => (
          <section key={day}>
            <h3 className="as-typed px-1.5 pt-2.5 pb-0.5 text-[0.9375rem] font-bold text-muted-foreground">
              {dayWords(day, days)}
            </h3>
            <ul>
              {plans.map((plan) => (
                <li key={plan.id}>
                  <button
                    type="button"
                    onClick={() => onPick(plan.id)}
                    className="press flex min-h-11 w-full cursor-pointer items-center gap-2.5 rounded-xl px-1.5 py-1 text-left hover:bg-accent"
                  >
                    <PlanPicture plan={plan} className="size-8.5" />
                    <span className="as-typed line-clamp-2 min-w-0 flex-1 text-[1.0625rem]/5 font-bold">
                      {nameOnDay(plan)}
                    </span>
                    <span className="shrink-0 text-[0.9375rem] font-semibold text-muted-foreground">
                      {timeOfPlan(plan)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}

/** The object that stands for a plan. A stay's is the key, as on its day. */
export const PlanPicture = ({
  plan,
  className,
}: {
  plan: Activity;
  className: string;
}) => (
  <Image
    src={isStay(plan) ? key : planObject(plan)}
    alt=""
    unoptimized
    className={`shrink-0 object-contain ${className}`}
  />
);
