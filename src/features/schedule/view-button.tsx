"use client";

import { ChevronDown } from "lucide-react";
import Link from "next/link";
import { Sheet } from "@/components/sheet";
import { type PlanView, ViewPicture } from "./view-pictures";

export type ViewChoice = {
  value: PlanView;
  label: string;
  href: string;
  /** The page is another one, so Back should return here. */
  push: boolean;
};

/**
 * One button that shows the layout in use and opens a picture of each. It
 * takes the room of one control however many views there are.
 */
export function ViewButton({
  current,
  choices,
}: {
  current: PlanView;
  choices: ViewChoice[];
}) {
  const now = choices.find(({ value }) => value === current);

  return (
    <span className="inline-flex" data-tour="plan-view">
      <Sheet
        title="View"
        triggerLabel={`View: ${now?.label ?? "Plan"}. Change it.`}
        triggerClassName="press inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-full border border-glass-border bg-glass-strong pr-3 pl-2.5 text-sm font-semibold whitespace-nowrap"
        trigger={
          <>
            <ViewPicture view={current} className="h-6 w-8" />
            {now?.label}
            <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
          </>
        }
      >
        <ul className="grid grid-cols-3 gap-3">
          {choices.map(({ value, label, href, push }) => (
            <li key={value}>
              <Link
                href={href}
                replace={!push}
                scroll={false}
                aria-current={value === current ? "true" : undefined}
                onClick={(event) =>
                  event.currentTarget.closest("dialog")?.close()
                }
                className="group block rounded-2xl text-center"
              >
                <span className="press grid h-24 place-items-center rounded-2xl border border-line bg-scene-ridge/60 text-muted-foreground transition-colors group-hover:border-foreground group-hover:text-foreground group-aria-[current]:border-primary group-aria-[current]:bg-primary group-aria-[current]:text-primary-foreground">
                  <ViewPicture view={value} className="h-14 w-[4.75rem]" />
                </span>
                <span className="mt-1.5 block text-sm font-semibold">
                  {label}
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </Sheet>
    </span>
  );
}
