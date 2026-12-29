"use client";

import Image, { type StaticImageData } from "next/image";
import type { ReactNode } from "react";
import type { OutfitFor } from "../actions";
import { GhostFigure } from "../ghost-figure";
import { useStartLook } from "../use-start-look";

/** What a look can be for on one day: its plans, or a part of the day. */
export type DayToDress = {
  day: string;
  label: string;
  plans: {
    id: string;
    title: string;
    time: string | null;
    picture: StaticImageData | null;
    /** How many looks it has already. */
    looks: number;
  }[];
  /** Where a look without a plan goes in each part of the day. */
  parts: { label: string; place: number }[];
};

/** Opens on this one: the dialog looks for the mark when it is shown. */
const startsHere = (button: HTMLButtonElement | null) =>
  button?.setAttribute("autofocus", "");

/**
 * "+ Look": a tap on what it is for goes straight to dressing it. It opens at
 * the first plan that nothing is chosen for.
 */
export function NewLook({
  days,
  wearer,
}: {
  days: DayToDress[];
  /** Whose it will be. */
  wearer: string | null;
}) {
  const { pending, start } = useStartLook();
  const missing = days
    .flatMap(({ plans }) => plans)
    .find(({ looks }) => looks === 0);

  return (
    <fieldset disabled={pending} className="space-y-5">
      <legend className="mb-3 text-sm text-muted-foreground">
        What is it for?
      </legend>
      {days.map(({ day, label, plans, parts }) => (
        <section key={day} aria-label={label}>
          <h3 className="eyebrow mb-1">{label}</h3>
          <ul className="-mx-2">
            {plans.map((plan) => (
              <li key={plan.id}>
                <button
                  type="button"
                  ref={plan === missing ? startsHere : undefined}
                  className="flex min-h-14 w-full cursor-pointer items-center gap-3 rounded-2xl px-2 py-1.5 text-left hover:bg-line/40"
                  onClick={() => start(plan.id, wearer)}
                >
                  <span className="grid size-10 shrink-0 place-items-center">
                    {plan.picture && (
                      <Image
                        src={plan.picture}
                        alt=""
                        className="max-h-10 w-auto object-contain"
                      />
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="as-typed line-clamp-2 font-semibold">
                      {plan.title}
                    </span>
                    {plan.time && (
                      <span className="block text-sm text-muted-foreground">
                        {plan.time}
                      </span>
                    )}
                  </span>
                  {plan.looks === 0 ? (
                    <GhostFigure className="h-11 w-auto shrink-0 text-hot [&_g]:[stroke-dasharray:11_8] [&_g]:stroke-[5]" />
                  ) : (
                    <span className="shrink-0 text-sm text-muted-foreground">
                      {plan.looks === 1 ? "1 look" : `${plan.looks} looks`}
                    </span>
                  )}
                </button>
              </li>
            ))}
          </ul>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className="mr-0.5 text-sm text-muted-foreground">
              No plan
            </span>
            {parts.map((part) => (
              <button
                key={part.label}
                type="button"
                className="chip min-h-11 cursor-pointer px-3"
                aria-label={`${label}, ${part.label.toLowerCase()}, no plan`}
                onClick={() => start({ day, place: part.place }, wearer)}
              >
                {part.label}
              </button>
            ))}
          </div>
        </section>
      ))}
    </fieldset>
  );
}

/** One tap for a look whose place is known: the plus on a part of a day. */
export function StartLook({
  wornFor,
  wearer,
  label,
  className,
  children,
}: {
  wornFor: NonNullable<OutfitFor>;
  wearer: string | null;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  const { pending, start } = useStartLook();
  return (
    <button
      type="button"
      aria-label={label}
      aria-busy={pending}
      className={className}
      onClick={() => start(wornFor, wearer)}
    >
      {children}
    </button>
  );
}
