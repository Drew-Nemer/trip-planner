"use client";

import { ClipboardPaste, X } from "lucide-react";
import { useRef, useState, useTransition } from "react";
import { saved } from "@/components/save-failed";
import { freeUntil } from "@/features/itinerary/cancel-by";
import { planKind } from "@/features/itinerary/kinds";
import { formatShortDay, formatTime } from "@/lib/dates";
import { saysCancelled } from "./cancelled";
import type { Around } from "./dates";
import { type Reading, type ReadPlan, readConfirmation } from "./read";

/** What follows the start: "to 11:35 AM", or when she checks out. */
function until(plan: ReadPlan): string | null {
  if (plan.category === "lodging") {
    if (!plan.end_day) return null;
    const time = plan.end_time ? `, ${formatTime(plan.end_time)}` : "";
    return `Check-out ${formatShortDay(plan.end_day)}${time}`;
  }
  return plan.end_time && `to ${formatTime(plan.end_time)}`;
}

type Found = ReadPlan & { was?: string };

/** The button says what happens: new plans are added, moved ones changed. */
function saveLabel(plans: Found[]): string {
  const moved = plans.filter(({ was }) => was).length;
  if (moved === 0) {
    return plans.length === 1 ? "Add to the plan" : `Add ${plans.length} plans`;
  }
  if (moved < plans.length) return `Save all ${plans.length}`;
  return moved === 1 ? "Change the time" : `Change ${moved} times`;
}

/**
 * Paste a booking confirmation and get its plans. The reading happens on
 * the phone, by pattern and not by AI, and nothing is saved until the
 * traveller has seen what was found and tapped Add.
 */
export function PasteConfirmation({
  around,
  onAdd,
  found,
  onLeave,
}: {
  /** The trip's first and last day. */
  around: Around;
  onAdd: (plans: ReadPlan[]) => Promise<unknown>;
  /**
   * Plans already read elsewhere, to open straight on the list to check. One
   * that is on the plan at another time comes with the time it `was`.
   */
  found?: Reading & { plans: Found[] };
  /**
   * Back to where the pasting was done, once they are added or given up.
   * Without it, adding closes the dialog this is in.
   */
  onLeave?: () => void;
}) {
  const [text, setText] = useState("");
  // Undefined until something has been read; null when nothing was found.
  const [reading, setReading] = useState<Reading | null | undefined>(found);
  const [plans, setPlans] = useState<Found[]>(found?.plans ?? []);
  const [pending, startTransition] = useTransition();
  const [failed, setFailed] = useState(false);
  // The text says the booking is off, and she has not chosen to go on.
  const [cancelled, setCancelled] = useState(false);
  const root = useRef<HTMLDivElement>(null);

  function read(pasted: string) {
    const found = readConfirmation(pasted, around);
    setReading(found);
    setPlans(found?.plans ?? []);
    setCancelled(saysCancelled(pasted));
  }

  function startOver() {
    if (onLeave) return onLeave();
    setText("");
    setReading(undefined);
    setPlans([]);
    setCancelled(false);
  }

  if (cancelled) {
    return (
      <div className="space-y-4">
        <div role="alert" className="as-typed space-y-1">
          <p className="font-medium">This booking looks cancelled</p>
          <p className="text-sm text-muted-foreground">
            What you pasted says so, and nothing was added. If it is on your
            plan already, open it there and tap Delete.
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {plans.length > 0 && (
            <button
              type="button"
              className="btn btn-quiet"
              onClick={() => setCancelled(false)}
            >
              Look at it anyway
            </button>
          )}
          <button
            type="button"
            className="btn btn-primary ml-auto"
            onClick={startOver}
          >
            Paste another
          </button>
        </div>
      </div>
    );
  }

  if (reading && plans.length > 0) {
    const ready = plans.every((plan) => plan.day);
    return (
      <div ref={root} className="space-y-4">
        <p className="as-typed text-sm text-muted-foreground">
          Read from {reading.source}. Have a look before adding. Anything can be
          changed afterwards by tapping the plan.
        </p>
        <ul className="divide-y divide-line border-y border-line">
          {plans.map((plan, index) => {
            const { icon: Icon, tint, label } = planKind(plan);
            const outside =
              plan.day !== null &&
              (plan.day < around.from || plan.day > around.to);
            const change = (next: Partial<ReadPlan>) =>
              setPlans(
                plans.map((other, at) =>
                  at === index ? { ...other, ...next } : other,
                ),
              );
            return (
              // biome-ignore lint/suspicious/noArrayIndexKey: two plans can read the same; the list only changes by removal
              <li key={index} className="flex items-start gap-3 py-3">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl ${tint}`}
                >
                  <Icon className="size-5" aria-label={label} />
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  {plan.was ? (
                    <Moved plan={plan} was={plan.was} />
                  ) : (
                    <>
                      <input
                        aria-label="What"
                        className="input as-typed font-medium"
                        maxLength={120}
                        value={plan.title}
                        onChange={(event) =>
                          change({ title: event.target.value })
                        }
                      />
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                        <input
                          type="date"
                          aria-label="Day"
                          className="input w-auto"
                          value={plan.day ?? ""}
                          onChange={(event) =>
                            change({ day: event.target.value || null })
                          }
                        />
                        <input
                          type="time"
                          aria-label={
                            plan.category === "lodging" ? "Check-in" : "Starts"
                          }
                          className="input w-auto"
                          value={plan.start_time?.slice(0, 5) ?? ""}
                          onChange={(event) =>
                            change({ start_time: event.target.value || null })
                          }
                        />
                        {until(plan) && (
                          <span className="text-sm">{until(plan)}</span>
                        )}
                      </div>
                    </>
                  )}
                  {!plan.day && (
                    <p className="as-typed text-sm text-clay">
                      No date found. Pick the day.
                    </p>
                  )}
                  {outside && (
                    <p className="as-typed text-sm text-clay">
                      This day is outside the trip, so it won’t show on the
                      plan.
                    </p>
                  )}
                  <dl className="as-typed space-y-0.5 text-sm text-muted-foreground">
                    {plan.location && <dd>{plan.location}</dd>}
                    {plan.confirmation && (
                      <dd>
                        Confirmation{" "}
                        <span className="font-mono">{plan.confirmation}</span>
                      </dd>
                    )}
                    {plan.entry && (
                      <dd>
                        To get in: {plan.entry}
                        {plan.entry_ready ? " (in hand)" : ""}
                      </dd>
                    )}
                    {plan.cancel_day && (
                      <dd>
                        {freeUntil({
                          day: plan.cancel_day,
                          time: plan.cancel_time,
                        })}
                      </dd>
                    )}
                    {plan.phone && <dd>{plan.phone}</dd>}
                    {plan.notes && <dd>{plan.notes}</dd>}
                  </dl>
                </div>
                {plans.length > 1 && (
                  <button
                    type="button"
                    aria-label={`Leave out ${plan.title}`}
                    className="-mr-2 grid size-11 shrink-0 cursor-pointer place-items-center rounded-full text-muted-foreground hover:bg-line/50"
                    onClick={() =>
                      setPlans(plans.filter((_, at) => at !== index))
                    }
                  >
                    <X className="size-5" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
        {failed && (
          // Said here as well, since the app's own notice sits under a panel.
          <p role="alert" className="as-typed text-sm text-clay">
            That didn’t save. Check your connection and tap Add again. What was
            read is still here.
          </p>
        )}
        <div className="flex items-center justify-between gap-3">
          <button type="button" className="btn btn-quiet" onClick={startOver}>
            Start over
          </button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={pending || !ready}
            onClick={() =>
              startTransition(async () => {
                const dialog = root.current?.closest("dialog");
                const worked = await saved(() => onAdd(plans));
                setFailed(!worked);
                if (!worked) return;
                if (onLeave) onLeave();
                else dialog?.close();
              })
            }
          >
            {pending ? "Saving…" : saveLabel(plans)}
          </button>
        </div>
      </div>
    );
  }

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        read(text);
      }}
    >
      <p className="as-typed text-sm text-muted-foreground">
        Copy the confirmation email or page for a train, flight, hotel, lift
        ticket or table, and paste all of it here.
      </p>
      <textarea
        aria-label="The confirmation"
        className="input as-typed"
        rows={7}
        value={text}
        placeholder="Paste here"
        onChange={(event) => {
          setText(event.target.value);
          setReading(undefined);
        }}
        onPaste={(event) => {
          // Pasting is the whole gesture: read it straight away.
          const pasted = event.clipboardData.getData("text");
          if (pasted.trim().length > 20 && !text.trim()) {
            event.preventDefault();
            setText(pasted);
            read(pasted);
          }
        }}
      />
      {reading === null && (
        <p role="alert" className="as-typed text-sm text-clay">
          Nothing in that looks like a booking: no date, time or confirmation
          number. Try pasting the whole email, or add the plan with the + beside
          its day.
        </p>
      )}
      <div className="flex justify-end">
        <button
          type="submit"
          className="btn btn-primary"
          disabled={!text.trim()}
        >
          <ClipboardPaste className="size-4" aria-hidden /> Read it
        </button>
      </div>
    </form>
  );
}

/** A booking that is on the plan already, whose time is another one now. */
function Moved({ plan, was }: { plan: ReadPlan; was: string }) {
  return (
    <div className="pt-0.5">
      <p className="as-typed font-medium break-words">{plan.title}</p>
      <p>
        {plan.day && `${formatShortDay(plan.day)}, `}
        <span className="font-semibold">
          {plan.start_time && formatTime(plan.start_time)}
        </span>{" "}
        <span className="text-sm whitespace-nowrap text-muted-foreground">
          was {formatTime(was)}
        </span>
      </p>
    </div>
  );
}
