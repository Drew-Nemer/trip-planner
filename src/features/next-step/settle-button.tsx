"use client";

import { ChevronRight, Plus } from "lucide-react";
import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { MENU_ROW } from "@/components/kit/menu-style";
import { toast } from "@/components/kit/toast-store";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { useNow } from "@/components/use-now";
import { useStartAdding } from "@/features/add-plan/adding";
import { PlanImage } from "@/features/photos/own-photos";
import { OBJECTS } from "@/features/pictures/set";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import { planObject } from "@/features/plan-panel/track";
import type { Stamp } from "@/lib/clock";
import type { OpenPoint } from "./open-points";
import { skipSteps, useSkipped } from "./skipped";

/**
 * The number of things still to settle, and the list that drops down from it.
 * A plan opens, what isn't there yet is asked for in the add panel, and the
 * packing opens on what to bring. From the day they leave it is gone: the trip
 * never shows what wasn't done.
 */
export function SettleButton({
  tripId,
  points,
  leaves,
  nowOnServer,
}: {
  tripId: string;
  points: OpenPoint[];
  /** The day the trip starts. */
  leaves: string;
  nowOnServer: Stamp | null;
}) {
  const openPlan = useOpenPlan();
  const startAdding = useStartAdding();
  const skipped = useSkipped(tripId);
  const today = useNow(nowOnServer)?.today;
  const open = points.filter(({ id }) => !skipped.includes(id));
  if (!today || today >= leaves || open.length === 0) return null;

  return (
    <span className="inline-flex" data-tour="to-settle">
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={`${open.length} still to settle`}
          className="strip-tool min-w-11 touch-none justify-center lg:gap-2"
        >
          <span
            aria-hidden
            className="grid h-6 min-w-6 place-items-center rounded-full bg-[#c22e18] px-1.5 text-sm leading-none font-extrabold text-white tabular-nums"
          >
            {open.length}
          </span>
          <span aria-hidden className="max-lg:hidden">
            to settle
          </span>
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="end"
          sideOffset={13}
          collisionPadding={10}
          className="w-[min(23.125rem,calc(100vw-1.25rem))] rounded-[1.375rem] p-2"
        >
          <DropdownMenuLabel className="px-2 pt-1.5 pb-1 text-[0.9375rem] font-bold">
            Still to settle
          </DropdownMenuLabel>
          {open.map((point) =>
            point.is === "pack" ? (
              <Row
                key={point.id}
                point={point}
                picture={<NotThereYet picture={OBJECTS.suitcase} />}
                end={<span className={DO_IT}>Pack</span>}
                href={point.href}
              />
            ) : point.is === "missing" ? (
              <Row
                key={point.id}
                point={point}
                picture={<NotThereYet picture={PICTURES[point.kind]} />}
                end={
                  <span className={`${DO_IT} gap-1 pl-2`}>
                    <Plus
                      className="size-4.5 text-current"
                      strokeWidth={2.6}
                      aria-hidden
                    />
                    Add
                  </span>
                }
                onPick={() => startAdding(point.start)}
              />
            ) : (
              <Row
                key={point.id}
                point={point}
                picture={
                  <PlanImage
                    planId={point.plan.id}
                    drawing={planObject(point.plan)}
                    className="size-11"
                  />
                }
                end={<ChevronRight className="size-4.5" aria-hidden />}
                onPick={() => openPlan(point.plan.id)}
              />
            ),
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem
            className={`${MENU_ROW} justify-center font-semibold text-foreground/72`}
            onSelect={() => {
              const undo = skipSteps(
                tripId,
                open.map(({ id }) => id),
              );
              toast("Put away for now", {
                action: { label: "Undo", onClick: undo },
              });
            }}
          >
            Leave these for now
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </span>
  );
}

/** What stands for the thing that isn't there yet. */
const PICTURES = {
  there: OBJECTS.train,
  between: OBJECTS.train,
  home: OBJECTS.train,
  stay: OBJECTS.stay,
  do: OBJECTS.outing,
};

const DO_IT =
  "flex h-9 items-center rounded-xl bg-foreground px-3 text-[0.9375rem] font-bold text-background";

function NotThereYet({ picture }: { picture: StaticImageData }) {
  return (
    <span className="grid size-11 place-items-center rounded-xl border-[1.5px] border-dashed border-foreground/60">
      <Image
        src={picture}
        alt=""
        unoptimized
        className="size-9 object-contain opacity-75"
      />
    </span>
  );
}

function Row({
  point: { is, title, about },
  picture,
  end,
  ...does
}: {
  point: OpenPoint;
  picture: ReactNode;
  end: ReactNode;
} & ({ onPick: () => void } | { href: string })) {
  const row = (
    <>
      {picture}
      <span className="min-w-0">
        <span
          className={`as-typed block text-base leading-5.25 font-extrabold break-words ${is === "plan" ? "" : "text-[#a3190f]"}`}
        >
          {title}
        </span>
        {about && (
          <span className="as-typed block text-[0.9375rem] leading-5 font-medium text-foreground/72">
            {about}
          </span>
        )}
      </span>
      {end}
    </>
  );
  const className =
    "grid min-h-14 cursor-pointer grid-cols-[2.75rem_minmax(0,1fr)_auto] gap-2.5 rounded-xl px-2 py-1.5 text-left";
  return "href" in does ? (
    <DropdownMenuItem asChild className={className}>
      <Link href={does.href}>{row}</Link>
    </DropdownMenuItem>
  ) : (
    <DropdownMenuItem onSelect={does.onPick} className={className}>
      {row}
    </DropdownMenuItem>
  );
}
