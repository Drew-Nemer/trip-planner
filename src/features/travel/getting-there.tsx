"use client";

import { ChevronDown, Clock, type LucideIcon, Timer } from "lucide-react";
import { useTransition } from "react";
import { saved } from "@/components/save-failed";
import type { Activity, TravelMode } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { type GettingThereChange, setGettingThere } from "./actions";
import { TRAVEL_MODE_VALUES, TRAVEL_MODES } from "./modes";
import { reachedBy, spareAt } from "./spare";
import { formatDrive, journeyWords, type PlanTiming } from "./timing";

/** What the app knows about reaching a plan before anyone says more. */
export type Reaching = {
  /** What they are catching, if it is a train, a flight or the like. */
  departs: TravelMode | null;
  /** The time to spare the app would pick, or null when none is called for. */
  usualSpare: number | null;
  /** True when that includes extra time for snow or ice on the road. */
  snow: boolean;
};

const JOURNEYS = [
  5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 75, 90, 120, 150, 180, 240, 300,
  360,
];
const SPARES = [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 150, 180, 240];

/** The choices with the picked one among them, whatever it is. */
const including = (choices: number[], picked: number | null) =>
  picked === null || choices.includes(picked)
    ? choices
    : [...choices, picked].sort((a, b) => a - b);

/**
 * How they get to a plan, in one line, and under it a chip for each part of
 * it: the way, how long it takes, and the time to spare. Each opens the
 * phone's own picker and saves on the pick.
 */
export function GettingThere({
  spaceKey,
  activity,
  tripMode,
  timing,
  reaching: { departs, usualSpare, snow },
}: {
  spaceKey: string;
  activity: Activity;
  tripMode: TravelMode;
  timing: PlanTiming | undefined;
  reaching: Reaching;
}) {
  const [pending, startTransition] = useTransition();
  const change = (fields: GettingThereChange) =>
    startTransition(async () => {
      await saved(() => setGettingThere(spaceKey, activity.id, fields));
    });

  const mode = reachedBy(activity, tripMode);
  const way = TRAVEL_MODES[mode];
  const lockedLeave = timing ? activity.leave_at : null;
  const minutes =
    activity.travel_minutes ??
    (timing && !activity.leave_at ? timing.travelMinutes : null);
  const at = spareAt(departs);
  const estimated =
    timing && activity.travel_minutes === null && !activity.leave_at;
  const addsSnow = snow && !lockedLeave && activity.spare_minutes === null;
  const spareWords = (spare: number) =>
    spare === 0 ? "Nothing to spare" : `${formatDrive(spare)} ${at}`;

  return (
    <div className={`space-y-2.5 ${pending ? "opacity-60" : ""}`}>
      {timing && (
        <p className="as-typed flex items-start gap-1.5 text-sm text-muted-foreground">
          <way.icon className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            <span className="inline-block first-letter:uppercase">
              {journeyWords(timing, timing.from)}
            </span>
            {timing.leaveBy && (
              <strong className="block font-semibold text-foreground">
                {lockedLeave
                  ? `Leave at ${formatTime(lockedLeave)}, as you set it`
                  : `Leave by ${formatTime(timing.leaveBy)}`}
              </strong>
            )}
          </span>
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        {/* A train's own way of going is part of what it is. */}
        {!departs && (
          <PickChip
            icon={way.icon}
            label="How you get there"
            face={way.label}
            value={activity.travel_mode ?? ""}
            disabled={pending}
            onPick={(picked) =>
              change({ travel_mode: (picked || null) as TravelMode | null })
            }
          >
            <option value="">
              The usual way ({TRAVEL_MODES[tripMode].label.toLowerCase()})
            </option>
            {TRAVEL_MODE_VALUES.map((value) => (
              <option key={value} value={value}>
                {TRAVEL_MODES[value].label}
              </option>
            ))}
          </PickChip>
        )}
        <PickChip
          icon={Clock}
          label={
            departs ? "How long it takes to get there" : "How long it takes"
          }
          face={minutes === null ? "How long?" : formatDrive(minutes)}
          value={activity.travel_minutes?.toString() ?? ""}
          disabled={pending}
          onPick={(picked) =>
            change({ travel_minutes: picked ? Number(picked) : null })
          }
        >
          <option value="">
            {way.byRoad || mode === "walk"
              ? "Estimate it from the map"
              : "Not known yet"}
          </option>
          {including(JOURNEYS, activity.travel_minutes).map((value) => (
            <option key={value} value={value}>
              {formatDrive(value)}
            </option>
          ))}
        </PickChip>
        {lockedLeave ? (
          <button
            type="button"
            className="plan-link min-h-11 cursor-pointer"
            disabled={pending}
            onClick={() => change({ leave_at: null })}
          >
            Work out when to leave
          </button>
        ) : (
          usualSpare !== null && (
            <PickChip
              icon={Timer}
              label={
                departs ? `How long to be ${at} ahead` : "Time to spare on top"
              }
              face={spareWords(activity.spare_minutes ?? usualSpare)}
              value={activity.spare_minutes?.toString() ?? ""}
              disabled={pending}
              onPick={(picked) =>
                change({ spare_minutes: picked ? Number(picked) : null })
              }
            >
              <option value="">
                What suits the way ({formatDrive(usualSpare)})
              </option>
              {including(SPARES, activity.spare_minutes).map((value) => (
                <option key={value} value={value}>
                  {spareWords(value)}
                </option>
              ))}
            </PickChip>
          )
        )}
      </div>
      {!timing?.leaveBy && !way.ownPace && activity.start_time && (
        <p className="text-sm text-muted-foreground">
          The app has no timetables. Say how long it takes, and it works out
          when to leave.
        </p>
      )}
      {(estimated || addsSnow) && (
        <p className="text-sm text-muted-foreground">
          {[
            estimated && "An estimate, without live traffic.",
            addsSnow && "Snow or ice is forecast, so there is more to spare.",
          ]
            .filter(Boolean)
            .join(" ")}
        </p>
      )}
    </div>
  );
}

/** A chip that says what is picked and opens the phone's own picker. */
function PickChip({
  icon: Icon,
  label,
  face,
  value,
  disabled,
  onPick,
  children,
}: {
  icon: LucideIcon;
  label: string;
  face: string;
  value: string;
  disabled: boolean;
  onPick: (value: string) => void;
  children: React.ReactNode;
}) {
  return (
    <label className="plan-link relative min-h-11 cursor-pointer focus-within:outline-2 focus-within:outline-offset-2">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span className="sr-only">{label}</span>
      <span aria-hidden>{face}</span>
      <ChevronDown className="size-4 text-muted-foreground" aria-hidden />
      <select
        className="absolute inset-0 size-full cursor-pointer opacity-0"
        value={value}
        disabled={disabled}
        onChange={(event) => onPick(event.target.value)}
      >
        {children}
      </select>
    </label>
  );
}
