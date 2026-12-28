"use client";

import { ChevronDown, ClipboardPaste, ListPlus, MapPin } from "lucide-react";
import { type ReactNode, useState } from "react";
import { QuickAdd } from "@/components/quick-add";
import { PasteConfirmation } from "@/features/confirmations/paste-confirmation";
import type { ReadPlan } from "@/features/confirmations/read";
import { StopForm } from "@/features/stops/stop-form";
import type { TravelMode } from "@/lib/database.types";
import { formatWeekday } from "@/lib/dates";
import type { ActionResult } from "@/lib/forms";
import { ActivityForm } from "./activity-form";

/**
 * What the Plan button opens: pick a day, type one line, and it is in. The
 * slower ways, a pasted confirmation, the full form and the next place on the
 * trip, stay folded until they are wanted.
 */
export function AddPlanPanel({
  days,
  openOn,
  tripMode,
  onAdd,
  onPaste,
  onSave,
  onStop,
  mail,
}: {
  days: string[];
  /** The day already chosen when the panel opens. */
  openOn: string;
  tripMode: TravelMode;
  onAdd: (day: string, input: string) => Promise<unknown>;
  onPaste: (plans: ReadPlan[]) => Promise<unknown>;
  onSave: (formData: FormData) => Promise<ActionResult>;
  /** Adds the next place the trip goes. */
  onStop: (formData: FormData) => Promise<ActionResult>;
  /** Another way to bring bookings in, shown under the paste box. */
  mail?: ReactNode;
}) {
  const [day, setDay] = useState(openOn);
  const [added, setAdded] = useState<string | null>(null);

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="field-label">Which day</legend>
        <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none]">
          {days.map((one) => (
            <label
              key={one}
              className="chip press min-h-11 shrink-0 cursor-pointer has-checked:border-foreground has-checked:font-semibold has-focus-visible:ring-2 has-focus-visible:ring-ring"
            >
              <input
                type="radio"
                name="add-plan-day"
                className="sr-only"
                checked={one === day}
                onChange={() => setDay(one)}
              />
              {formatWeekday(one).slice(0, 3)} {Number(one.slice(8))}
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <QuickAdd
          onAdd={async (input) => {
            await onAdd(day, input);
            setAdded(`Added to ${formatWeekday(day)}: ${input}`);
          }}
          label={`Add a plan for ${formatWeekday(day)}`}
          placeholder="Dinner 7pm, or “skiing?”"
        />
        <p aria-live="polite" className="mt-2 text-sm text-muted-foreground">
          {added ??
            "Add a time if you know it. A question mark makes it a maybe."}
        </p>
      </div>
      <div className="divide-y divide-border border-y border-border">
        <Fold icon={<ClipboardPaste />} title="Paste a confirmation">
          <PasteConfirmation
            around={{ from: days[0], to: days[days.length - 1] }}
            onAdd={onPaste}
          />
          {mail}
        </Fold>
        <Fold icon={<ListPlus />} title="Fill in every detail">
          <ActivityForm
            key={day}
            action={onSave}
            day={day}
            tripMode={tripMode}
          />
        </Fold>
        <Fold icon={<MapPin />} title="Add a stop">
          <StopForm
            key={day}
            action={onStop}
            arriveOn={day}
            submitLabel="Add"
          />
        </Fold>
      </div>
    </div>
  );
}

function Fold({
  icon,
  title,
  children,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
}) {
  return (
    <details className="group">
      <summary className="flex min-h-12 cursor-pointer list-none items-center gap-3 text-[15px] font-medium [&::-webkit-details-marker]:hidden [&_svg]:size-5">
        <span className="text-muted-foreground">{icon}</span>
        <span className="flex-1">{title}</span>
        <ChevronDown
          className="text-muted-foreground transition-transform group-open:rotate-180"
          aria-hidden
        />
      </summary>
      <div className="pt-1 pb-4">{children}</div>
    </details>
  );
}
