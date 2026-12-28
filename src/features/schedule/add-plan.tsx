"use client";

import { type ReactNode, useRef, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { Sheet } from "@/components/sheet";
import { ActivityForm } from "@/features/itinerary/activity-form";
import { planKind } from "@/features/itinerary/kinds";
import { parseQuickActivity } from "@/features/itinerary/quick-add";
import type { TravelMode } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import type { ActionResult } from "@/lib/forms";
import { timeAt } from "./layout";

export type AddTo = {
  day: string;
  /** The day in words: "Saturday, Jan 2". */
  name: string;
  tripMode: TravelMode;
  /** Adds a plan from one typed line, at `time` unless the line says one. */
  onAdd: (text: string, time: string | null) => Promise<unknown>;
  /** Saves the full form. */
  onSave: (formData: FormData) => Promise<ActionResult>;
};

/**
 * One field for a new plan. The day is known, and the time too when an hour
 * was tapped, so a name and Enter is enough. A time in the words wins:
 * "Museum 2pm". What it will be saved as is written under the field.
 */
function NewPlan({
  to,
  time,
  suggested,
}: {
  to: AddTo;
  time: string | null;
  suggested: string;
}) {
  const [text, setText] = useState("");
  const [detailed, setDetailed] = useState(false);
  const [nameless, setNameless] = useState(false);
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement | null>(null);
  const read = parseQuickActivity(text);
  const at = read?.start_time ?? time;

  if (detailed) {
    return (
      <ActivityForm
        action={to.onSave}
        day={to.day}
        start={{
          title: read?.title,
          category: read?.category,
          status: read?.status,
          start_time: at,
          end_time: read?.end_time,
        }}
        tripMode={to.tripMode}
      />
    );
  }

  const kind = read && planKind(read);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (!read) {
          setNameless(true);
          input.current?.focus();
          return;
        }
        startTransition(async () => {
          // A failed save says so, and what was typed stays in the field.
          if (await saved(() => to.onAdd(text, time))) {
            input.current?.closest("dialog")?.close();
          }
        });
      }}
    >
      <input
        ref={(element) => {
          input.current = element;
          // Where the panel puts the cursor as it opens, not on Close.
          element?.setAttribute("autofocus", "");
        }}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setNameless(false);
        }}
        className="input"
        aria-label="What is the plan?"
        aria-describedby="new-plan-reads"
        aria-invalid={nameless}
        placeholder={suggested}
        maxLength={300}
        enterKeyHint="done"
        autoComplete="off"
      />
      <p
        id="new-plan-reads"
        className="mt-2.5 flex min-h-6 items-center gap-2 text-sm"
      >
        {kind && (
          <span
            className={`grid size-6 shrink-0 place-items-center rounded-md ${kind.tint}`}
          >
            <kind.icon className="size-4" aria-hidden />
            <span className="sr-only">{kind.label}, </span>
          </span>
        )}
        <span>
          <span className="font-semibold">
            {to.name}
            {at ? ` at ${formatTime(at)}` : ", any time"}
          </span>
          {read?.status === "idea" && " (a maybe)"}
        </span>
      </p>
      <p
        role={nameless ? "alert" : undefined}
        className={`mt-1 text-sm ${nameless ? "text-hot" : "text-muted-foreground"}`}
      >
        {nameless
          ? "Type a name first, like “Museum”."
          : at
            ? "For another time, type it: “Museum 2pm”."
            : "Type a time with it if there is one: “Museum 2pm”."}
      </p>
      <div className="mt-5 flex items-center justify-between gap-3">
        <button
          type="button"
          className="btn btn-quiet"
          disabled={pending}
          onClick={() => setDetailed(true)}
        >
          More details
        </button>
        <button type="submit" className="btn btn-primary" disabled={pending}>
          {pending ? "Adding…" : "Add plan"}
        </button>
      </div>
    </form>
  );
}

/** The button by a day's date that adds a plan to that day. */
export function AddPlan({ to, children }: { to: AddTo; children: ReactNode }) {
  return (
    <Sheet
      title="New plan"
      triggerLabel={`Add a plan for ${to.name}`}
      triggerClassName="press relative mr-1 mb-1 inline-flex h-7 min-w-7 shrink-0 cursor-pointer items-center justify-center gap-0.5 rounded-full border border-foreground bg-card px-1.5 text-xs font-semibold before:absolute before:-inset-2 hover:bg-primary hover:text-primary-foreground"
      trigger={children}
    >
      <NewPlan
        to={to}
        time={null}
        suggested="Dinner 7pm, or “sushi?” for a maybe"
      />
    </Sheet>
  );
}

/**
 * The free hours of a day. Tap one and the new plan starts there, to the
 * half hour; a mouse shows the time it is over. It lies under the plans, and
 * out of the keyboard's way, which has the button by the date.
 */
export function FreeHours({
  to,
  fromHour,
  toHour,
}: {
  to: AddTo;
  fromHour: number;
  toHour: number;
}) {
  const [over, setOver] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const id = `free-hours-${to.day}`;
  const under = (element: HTMLElement, y: number) => {
    const box = element.getBoundingClientRect();
    return timeAt((y - box.top) / box.height, fromHour, toHour);
  };
  const [hour, minute] = (over ?? "0:0").split(":").map(Number);

  return (
    <>
      <button
        type="button"
        tabIndex={-1}
        aria-label={`Add a plan on ${to.name}, at the hour you tap`}
        className="absolute inset-0 w-full cursor-pointer"
        onPointerMove={(event) => {
          if (event.pointerType === "mouse") {
            setOver(under(event.currentTarget, event.clientY));
          }
        }}
        onPointerLeave={() => setOver(null)}
        onClick={(event) => {
          setPicked(under(event.currentTarget, event.clientY));
          setOver(null);
          document.getElementById(id)?.click();
        }}
      >
        {over && (
          <span
            className="label-tiny absolute inset-x-px flex items-center rounded-lg border border-dashed border-foreground/50 bg-card px-1.5"
            style={{
              top: `calc(var(--hour) * ${hour + minute / 60 - fromHour})`,
              height: "calc(var(--hour) / 2)",
            }}
          >
            + {formatTime(over)}
          </span>
        )}
      </button>
      <Sheet
        title="New plan"
        trigger={null}
        triggerId={id}
        triggerClassName="hidden"
      >
        <NewPlan to={to} time={picked} suggested="Dinner, ski lesson…" />
      </Sheet>
    </>
  );
}
