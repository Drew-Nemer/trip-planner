"use client";

import {
  Banknote,
  Check,
  Clock,
  Globe,
  type LucideIcon,
  MapPin,
  Phone,
  Plus,
  StickyNote,
  Ticket as TicketIcon,
} from "lucide-react";
import { type ReactNode, useRef, useState } from "react";
import { readTyped } from "@/components/kept-typing";
import { money } from "@/features/bookings/opened-facts";
import { cancelBy } from "@/features/itinerary/cancel-by";
import type { PlanChange } from "@/features/itinerary/change-plan";
import { setCheckQuiet } from "@/features/itinerary/check-actions";
import { directionsLink } from "@/features/itinerary/maps";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { CancelBy } from "@/features/plan-panel/edit-side";
import { EditRow, Pen } from "@/features/plan-panel/parts";
import { PlanTicket } from "@/features/plan-panel/plan-ticket";
import {
  SavedText,
  type SavedTextHandle,
} from "@/features/plan-panel/saved-text";
import type {
  OpenablePlan,
  PanelView,
  TripFacts,
} from "@/features/plan-panel/types";
import { useEdits } from "@/features/plan-panel/use-plan-edits";
import { FillFrom } from "@/features/still-open/fill-from";
import { fillPlan, saysOf } from "@/features/still-open/fill-plan";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { daysBetween, formatShortDay, formatTime } from "@/lib/dates";

/** What is typed right on the profile, one field at a time. */
type Typed = "confirmation" | "phone" | "url" | "notes";

const FIELDS: Record<
  Typed,
  { label: string; icon: LucideIcon; maxLength: number }
> = {
  confirmation: { label: "Booking number", icon: Check, maxLength: 80 },
  phone: { label: "Phone", icon: Phone, maxLength: 40 },
  url: { label: "Website", icon: Globe, maxLength: 500 },
  notes: { label: "Note", icon: StickyNote, maxLength: 2000 },
};

/** "example.com/river-inn" */
const shortLink = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/i, "").replace(/\/$/, "");

/**
 * The place they sleep, on its own opened plan: when they check in and out,
 * whether it is booked, where it is, how to reach it, and what to remember
 * about it. Every line is changed where it stands, and what isn't known yet
 * is a small mark to fill in.
 */
export function StayProfile({
  plan,
  trip,
  now,
  settled,
  act,
  onView,
  children,
}: {
  plan: OpenablePlan;
  trip: TripFacts;
  now: Stamp | null;
  /** It is behind them, or was skipped. */
  settled: boolean;
  act: (words: string, change: PlanChange) => void;
  onView: (view: PanelView) => void;
  /** What every opened plan can do, right under its days. */
  children?: ReactNode;
}) {
  const stay = plan.activity;
  const { change, here } = useEdits();
  // Words that were typed and not saved bring their field back.
  const [typing, setTyping] = useState<Typed | null>(
    () =>
      (Object.keys(FIELDS) as Typed[]).find((field) =>
        readTyped(here + FIELDS[field].label),
      ) ?? null,
  );
  const [cancels, setCancels] = useState(false);
  // Stays once asked for, since pasting takes the cursor out of the field.
  const [isNumbering, setNumbering] = useState(typing === "confirmation");
  const field = useRef<SavedTextHandle>(null);

  const type = (next: Typed) => {
    if (next === "confirmation") setNumbering(true);
    // A phone may leave the cursor in the field when a button is tapped.
    void field.current?.save();
    setTyping(next);
  };
  const go = (view: PanelView) => {
    void field.current?.save();
    onView(view);
  };
  const typed = (which: Typed) => {
    const { label, maxLength } = FIELDS[which];
    return (
      // biome-ignore lint/a11y/noStaticElementInteractions: it only hears the field inside it
      <div
        className="py-2"
        onBlur={async () => {
          // It stays open with the words in it when they could not be kept.
          if ((await field.current?.save()) === false) return;
          setTyping((open) => (open === which ? null : open));
        }}
      >
        <SavedText
          key={which}
          ref={field}
          label={label}
          value={stay[which]}
          maxLength={maxLength}
          leads
          onSave={(text) => change({ [which]: text })}
          {...(which === "phone" && { type: "tel", autoComplete: "off" })}
          {...(which === "url" && { inputMode: "url", autoCapitalize: "none" })}
          {...(which === "confirmation" && { autoCapitalize: "characters" })}
          {...(which === "notes" && {
            lines: 4,
            placeholder: "Room, wifi, door code, parking",
          })}
        />
      </div>
    );
  };

  const [place, ...address] = (stay.location ?? "").split(/,\s*/);
  const isBooked = stay.status === "booked" || Boolean(stay.confirmation);
  const cancel =
    now && !settled && stay.cancel_day
      ? cancelBy(
          stay.status,
          { day: stay.cancel_day, time: stay.cancel_time },
          now,
        )
      : null;
  // Of use while there is still time to think about it.
  const canCancel =
    isBooked && now !== null && daysBetween(now.slice(0, 10), stay.day) > 2;
  const web = stay.url && /^https?:/i.test(stay.url) ? stay.url : null;

  const open = !settled && plan.open?.about === "booking" ? plan.open : null;
  const from = !settled && (
    <div className="mt-3">
      <p className="mb-2 text-[13.5px] leading-[18px] font-semibold text-muted-foreground">
        Fill it in from the confirmation
      </p>
      <FillFrom
        plan={stay}
        trip={trip}
        onFound={(read) => {
          const fill = fillPlan(stay, read, trip);
          act(saysOf(fill), fill.change);
          // The number stands on the ticket now, so nothing asks for it.
          if (typing === "confirmation" && fill.change.confirmation) {
            field.current?.show(fill.change.confirmation);
            setTyping(null);
          }
          setNumbering(false);
          return null;
        }}
      />
    </div>
  );

  const missing: { label: string; onAdd: () => void }[] = [
    (isBooked || !open) &&
      !stay.confirmation &&
      typing !== "confirmation" && {
        label: "Booking number",
        onAdd: () => type("confirmation"),
      },
    !stay.location && { label: "Address", onAdd: () => go("place") },
    !stay.phone &&
      typing !== "phone" && { label: "Phone", onAdd: () => type("phone") },
    !stay.url &&
      typing !== "url" && { label: "Website", onAdd: () => type("url") },
    !stay.notes &&
      typing !== "notes" && { label: "Note", onAdd: () => type("notes") },
    canCancel &&
      !stay.cancel_day &&
      !cancels && { label: "Free to cancel", onAdd: () => setCancels(true) },
  ].filter((one) => typeof one === "object");

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: the buttons inside do the work
    <div
      // The field being typed in keeps the cursor until a tap has landed.
      // Closing it on the way would move the button from under the finger.
      onMouseDown={(event) => {
        const { target } = event;
        if (typing && target instanceof Element && target.closest("button")) {
          event.preventDefault();
        }
      }}
    >
      <Nights stay={stay} onView={settled ? undefined : go} />
      {children}
      {isBooked ? (
        <PlanTicket
          // The number first: it is what the desk asks for.
          words={
            stay.confirmation
              ? { title: stay.confirmation, detail: "Booked" }
              : { title: "Booked", detail: null }
          }
          toGet={false}
          onOpen={() => type("confirmation")}
          onHave={() => {}}
        />
      ) : (
        open && (
          <NotBooked
            openKey={open.key}
            trip={trip}
            onBooked={() => act("Booked", { status: "booked" })}
          >
            {from}
          </NotBooked>
        )
      )}
      {isBooked && !stay.confirmation && isNumbering && from}
      {typing === "confirmation" && (
        <div className="mt-2">
          {typed("confirmation")}
          {stay.status === "booked" && !stay.confirmation && (
            <button
              type="button"
              className="min-h-11 cursor-pointer text-sm font-semibold text-muted-foreground underline underline-offset-4"
              onClick={() => act("Not booked yet", { status: "planned" })}
            >
              Not booked after all
            </button>
          )}
        </div>
      )}
      <ul className="mt-2">
        {stay.location && (
          <EditRow
            first
            icon={MapPin}
            title={place}
            detail={address.join(", ")}
            aside={
              <Go
                href={directionsLink(null, plan.findOnMap ?? stay.location)}
                label={`Directions to ${stay.title}`}
              >
                Directions
              </Go>
            }
            onOpen={() => go("place")}
          />
        )}
        {typing === "phone" ? (
          <li>{typed("phone")}</li>
        ) : (
          stay.phone && (
            <EditRow
              icon={Phone}
              title={stay.phone}
              aside={
                <Go href={`tel:${stay.phone}`} label={`Call ${stay.title}`}>
                  Call
                </Go>
              }
              onOpen={() => type("phone")}
            />
          )
        )}
        {typing === "url" ? (
          <li>{typed("url")}</li>
        ) : (
          stay.url && (
            <EditRow
              icon={Globe}
              title={shortLink(stay.url)}
              aside={
                web && (
                  <Go href={web} label={`Open the website of ${stay.title}`}>
                    Open
                  </Go>
                )
              }
              onOpen={() => type("url")}
            />
          )
        )}
        {cancels ? (
          <li className="py-2">
            <CancelBy activity={stay} trip={trip} onChange={change} />
          </li>
        ) : (
          cancel && (
            <EditRow
              icon={Clock}
              title={cancel.text}
              onOpen={() => setCancels(true)}
            />
          )
        )}
        {stay.entry && (
          <EditRow
            icon={TicketIcon}
            title={stay.entry}
            onOpen={() => go("booking")}
          />
        )}
        {stay.cost !== null && (
          <li className="flex min-h-14 items-center gap-[13px] border-t border-[#111114]/10 text-[16.5px] font-bold">
            <Banknote
              className="size-[23px] shrink-0 text-[#302c7c]"
              strokeWidth={2}
              aria-label="Cost"
            />
            {money(Number(stay.cost))}
          </li>
        )}
        {typing === "notes" ? (
          <li>{typed("notes")}</li>
        ) : (
          stay.notes && <Note text={stay.notes} onOpen={() => type("notes")} />
        )}
      </ul>
      {missing.length > 0 && (
        <div className="mt-2.5 flex flex-wrap gap-2">
          {missing.map(({ label, onAdd }) => (
            <button
              key={label}
              type="button"
              aria-label={`Add ${label.toLowerCase()}`}
              className="press flex h-11 cursor-pointer items-center gap-1 rounded-[14px] border-[1.5px] border-dashed border-[#302c7c]/55 pr-3.5 pl-2.5 text-[15px] font-bold text-[#302c7c]"
              onClick={onAdd}
            >
              <Plus className="size-4.5" strokeWidth={2.6} aria-hidden />
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** From the day they arrive to the day they leave. Each side is a button. */
function Nights({
  stay,
  onView,
}: {
  stay: Activity;
  /** Left out where the days can't be changed. */
  onView?: (view: PanelView) => void;
}) {
  const nights = stay.end_day ? daysBetween(stay.day, stay.end_day) : null;
  return (
    <div className="relative mt-3 grid grid-cols-2 rounded-[18px] bg-[#eeedf6]">
      <End
        label="Check in"
        day={stay.day}
        time={stay.start_time}
        onOpen={onView && (() => onView("when"))}
      />
      <End
        label="Check out"
        day={stay.end_day}
        time={stay.end_time}
        onOpen={onView && (() => onView("checkout"))}
      />
      {nights !== null && (
        <span className="pointer-events-none absolute top-[7px] left-1/2 -translate-x-1/2 rounded-full bg-white px-2.5 text-[13px] leading-6 font-bold whitespace-nowrap text-[#302c7c] shadow-[0_0_0_1px_rgb(48_44_124/0.12)]">
          {nights} {nights === 1 ? "night" : "nights"}
        </span>
      )}
    </div>
  );
}

function End({
  label,
  day,
  time,
  onOpen,
}: {
  label: string;
  day: string | null;
  time: string | null;
  onOpen?: () => void;
}) {
  const isOut = label === "Check out";
  const look = `flex min-h-[84px] flex-col px-3.5 py-2.5 ${isOut ? "items-end text-right" : "items-start text-left"}`;
  const words = (
    <>
      <span className="text-[13.5px] leading-[18px] font-semibold text-muted-foreground">
        {label}
      </span>
      <b className="text-[19px] leading-6 font-extrabold whitespace-nowrap tabular-nums">
        {day ? formatShortDay(day) : "Which day?"}
      </b>
      {time && (
        <span className="text-[15px] leading-5 font-bold tabular-nums">
          {formatTime(time)}
        </span>
      )}
      {onOpen && (
        <span className="mt-auto text-[14.5px] leading-6 font-extrabold text-[#302c7c]">
          Change
        </span>
      )}
    </>
  );
  return onOpen ? (
    <button
      type="button"
      aria-label={`${label}, ${day ? formatShortDay(day) : "no day yet"}${time ? `, ${formatTime(time)}` : ""}. Change it`}
      className={`press cursor-pointer rounded-[18px] hover:bg-[#302c7c]/6 ${look}`}
      onClick={onOpen}
    >
      {words}
    </button>
  ) : (
    <div className={look}>{words}</div>
  );
}

/** The one question a place to stay raises, with its two answers. */
function NotBooked({
  openKey,
  trip,
  onBooked,
  children,
}: {
  /** What "No booking needed" remembers. */
  openKey: string;
  trip: TripFacts;
  onBooked: () => void;
  /** Where its booking can come from. */
  children: ReactNode;
}) {
  const run = usePlanRun();
  const quiet = (on: boolean) => () =>
    setCheckQuiet(trip.spaceKey, trip.tripId, openKey, on);
  return (
    <div className="mt-4 rounded-[18px] border-[1.5px] border-dashed border-[#302c7c]/40 px-3.5 py-3">
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1 text-base leading-5 font-extrabold">
          Not booked yet
        </p>
        <button
          type="button"
          className="press flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[14px] bg-[#302c7c] pr-3.5 pl-3 text-[15px] font-extrabold text-white"
          onClick={onBooked}
        >
          <Check className="size-4.5" strokeWidth={2.8} aria-hidden />
          It’s booked
        </button>
      </div>
      {children}
      <button
        type="button"
        className="-mb-1.5 min-h-11 cursor-pointer text-sm font-semibold text-muted-foreground underline underline-offset-4"
        onClick={() => run("No booking needed", quiet(true), quiet(false))}
      >
        No booking needed
      </button>
    </div>
  );
}

/** All of it, however long: a door code must never be cut off. */
function Note({ text, onOpen }: { text: string; onOpen: () => void }) {
  return (
    <li className="border-t border-[#111114]/10">
      <button
        type="button"
        className="flex min-h-14 w-full cursor-pointer items-start gap-[13px] py-3.5 text-left"
        onClick={onOpen}
      >
        <StickyNote
          className="size-[23px] shrink-0 text-[#302c7c]"
          strokeWidth={2}
          aria-hidden
        />
        <span className="as-typed min-w-0 flex-1 text-[16px] leading-[22px] font-semibold break-words whitespace-pre-line">
          {text}
        </span>
        <Pen />
      </button>
    </li>
  );
}

/** What a line is for when it isn't being changed: call it, go there. */
function Go({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  const isWeb = /^https?:/i.test(href);
  return (
    <a
      href={href}
      aria-label={label}
      {...(isWeb && { target: "_blank", rel: "noreferrer" })}
      className="press ml-2 flex h-11 shrink-0 items-center rounded-[14px] bg-[#302c7c]/8 px-3.5 text-[15px] font-bold text-[#302c7c] hover:bg-[#302c7c]/14 max-[359px]:px-2 max-[359px]:text-sm"
    >
      {children}
    </a>
  );
}
