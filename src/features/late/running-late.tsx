"use client";

import { AlarmClock, Phone } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { SheetPanel, usePanel } from "@/components/sheet";
import { useNow } from "@/components/use-now";
import { setTimesTogether } from "@/features/itinerary/check-actions";
import { dayStart } from "@/features/itinerary/slots";
import { useKept } from "@/features/navigation/trip-place";
import { type Placed, placePlan, putBack } from "@/features/shelf/actions";
import { formatDrive } from "@/features/travel/timing";
import type { Stamp } from "@/lib/clock";
import {
  canBeLate,
  type LateMove,
  type LateStop,
  type LateTrouble,
  peopleApart,
  runLate,
} from "./late";
import {
  doWords,
  movedWords,
  moveWords,
  skipWords,
  tightWords,
  troubleWords,
} from "./late-words";
import { RUNNING_LATE_ID } from "./open";

const MINUTES = [10, 15, 20, 30, 45, 60];
const USUAL = 15;

type Named = { id: string; name: string };

type Today = {
  spaceKey: string;
  tripId: string;
  stops: LateStop[];
  people: Named[];
};

/** The button for it, there only while they can be late for something. */
export function RunningLate({
  nowOnServer,
  short = false,
  ...today
}: Today & { nowOnServer: Stamp; short?: boolean }) {
  const clock = useNow(nowOnServer);
  const { isThere, open, panel } = usePanel();
  if (!clock) return null;
  const now = dayStart(clock.today) + clock.minutes;
  if (!isThere && !canBeLate(today.stops, now)) return null;
  return (
    <>
      <button
        id={RUNNING_LATE_ID}
        type="button"
        onClick={open}
        aria-label={short ? "Running late?" : undefined}
        className="glass-strong press inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3.5 text-sm font-bold whitespace-nowrap text-foreground"
      >
        <AlarmClock className="size-4.5" strokeWidth={2.2} aria-hidden />
        {short ? (
          <>
            <span className="min-[900px]:hidden">Late?</span>
            <span className="max-[899.9px]:hidden">Running late?</span>
          </>
        ) : (
          "Running late?"
        )}
      </button>
      {isThere && (
        <SheetPanel title="Running late" {...panel}>
          <HowLate {...today} now={now} onDone={() => panel.onClose()} />
        </SheetPanel>
      )}
    </>
  );
}

/** How late, what that does to the rest of today, and one button for it. */
function HowLate({
  spaceKey,
  tripId,
  stops: latest,
  people,
  now,
  onDone,
}: Today & {
  /** Minutes on the clock that counts through the trip. */
  now: number;
  onDone: () => void;
}) {
  // As they were when it was opened. A move whose answer got lost may be in
  // the latest, and a second tap would be late on top of late.
  const [stops] = useState(latest);
  const [minutes, setMinutes] = useState(USUAL);
  const split = peopleApart(stops, now);
  const choices = people.filter(({ id }) => split.includes(id));
  const kept = useKept(tripId).who ?? null;
  /** Undefined until somebody is picked here: then it is whose day is open. */
  const [picked, setPicked] = useState<string | null>();
  const who =
    choices.find(({ id }) => id === (picked === undefined ? kept : picked)) ??
    null;
  /** Whom to name: nobody, when it is for all who are here. */
  const namesOf = ({ goers }: LateTrouble) =>
    choices.every(({ id }) => !goers || goers.includes(id))
      ? []
      : choices.filter(({ id }) => goers?.includes(id)).map((one) => one.name);
  const [isSaving, startSaving] = useTransition();
  const { moves, troubles, tight, skip } = runLate(
    stops,
    now,
    minutes,
    who?.id ?? null,
  );

  const apply = () =>
    startSaving(async () => {
      let moved: string[] = [];
      let left: Placed | null = null;
      const worked = await saved(async () => {
        if (moves.length > 0) moved = await setTimesTogether(spaceKey, moves);
        if (skip) left = await placePlan(spaceKey, skip.id, { to: "shelf" });
      });
      if (!worked) return;
      onDone();
      const back = moves
        .filter(({ id }) => moved.includes(id))
        .map(({ id, from, to }) => ({ id, from: to, to: from }));
      const was = (left as Placed | null)?.undo ?? [];
      const says = [
        skip && `${skip.title} waits with your ideas.`,
        moves.length > 0 && movedWords(moves, moved),
      ];
      const undo = async () => {
        if (was.length > 0) await putBack(spaceKey, tripId, was);
        if (back.length > 0) await setTimesTogether(spaceKey, back);
      };
      toast(
        says.filter(Boolean).join(" "),
        back.length + was.length > 0
          ? { action: { label: "Undo", onClick: () => saved(undo) } }
          : undefined,
      );
    });

  return (
    <div className="space-y-4">
      <Choices
        label="How late"
        options={MINUTES.map((value) => ({ value, says: formatDrive(value) }))}
        value={minutes}
        onPick={setMinutes}
      />
      {choices.length > 1 && (
        <Choices
          label="Who is late"
          options={[
            { value: null, says: choices.length === 2 ? "Both" : "Everyone" },
            ...choices.map(({ id, name }) => ({ value: id, says: name })),
          ]}
          value={who?.id ?? null}
          onPick={setPicked}
        />
      )}
      <div aria-live="polite" className="as-typed space-y-2.5">
        {troubles.map((trouble) => (
          <div
            key={`${trouble.id}-${trouble.why}`}
            className="flex items-center gap-3 rounded-2xl bg-card py-2.5 pr-2.5 pl-3.5"
          >
            <p className="min-w-0 flex-1 font-semibold break-words">
              {troubleWords(trouble, namesOf(trouble))}
            </p>
            {trouble.phone && (
              <a
                href={`tel:${trouble.phone}`}
                aria-label={`Call ${trouble.title}`}
                className="press inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full bg-secondary px-4 font-bold"
              >
                <Phone className="size-4" strokeWidth={2.4} aria-hidden />
                Call
              </a>
            )}
          </div>
        ))}
        {tight.map((one) => (
          <p key={one.id} className="px-0.5">
            {tightWords(one)}
          </p>
        ))}
        {skip && (
          <p className="rounded-2xl bg-card px-3.5 py-2.5 font-semibold break-words">
            {skipWords(skip)}
          </p>
        )}
        {moves.length > 0 && (
          <ul>
            {moves.map((one) => (
              <Move key={one.id} {...one} />
            ))}
          </ul>
        )}
        {!skip && moves.length + troubles.length + tight.length === 0 && (
          <p className="px-0.5">You have time. Nothing has to move.</p>
        )}
      </div>
      {(skip || moves.length > 0) && (
        <button
          type="button"
          className="btn btn-primary min-h-12 w-full"
          aria-disabled={isSaving}
          onClick={() => {
            if (!isSaving) apply();
          }}
        >
          {isSaving ? "Moving…" : doWords(moves, skip)}
        </button>
      )}
    </div>
  );
}

/** One plan with its old time and the new one. */
function Move({ title, from, to }: LateMove) {
  const { was, is } = moveWords({ from, to });
  return (
    <li className="flex items-baseline gap-3 px-0.5 py-1.5">
      <span className="min-w-0 flex-1 font-semibold break-words">{title}</span>
      <span className="shrink-0 tabular-nums">
        <s className="text-muted-foreground">
          <span className="sr-only">was </span>
          {was}
        </s>{" "}
        <b>
          <span className="sr-only">now </span>
          {is}
        </b>
      </span>
    </li>
  );
}

function Choices<Value extends string | number | null>({
  label,
  options,
  value,
  onPick,
}: {
  label: string;
  options: { value: Value; says: string }[];
  value: Value;
  onPick: (value: Value) => void;
}) {
  return (
    <fieldset className="flex flex-wrap gap-1.5">
      <legend className="sr-only">{label}</legend>
      {options.map((option) => (
        <button
          key={option.value}
          type="button"
          aria-pressed={option.value === value}
          onClick={() => onPick(option.value)}
          className={`chip press min-h-11 cursor-pointer px-3.5 ${option.value === value ? "chip-on" : ""}`}
        >
          {option.says}
        </button>
      ))}
    </fieldset>
  );
}
