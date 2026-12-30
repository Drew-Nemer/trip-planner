"use client";

import { ArrowUpRight, Camera, Check, Phone, X } from "lucide-react";
import {
  type CSSProperties,
  type ReactNode,
  useEffect,
  useRef,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import type { Now } from "@/components/use-now";
import { setEntryReady } from "@/features/itinerary/actions";
import { usePhoto } from "@/features/photos/use-photo";
import { lightAt, sceneFiles } from "@/features/pictures/scene-files";
import type { Activity } from "@/lib/database.types";
import { BookingNumber } from "./booking-number";
import type { Ticket } from "./booking-ticket";
import { openedFacts } from "./opened-facts";
import { PlanStand } from "./plan-stand";
import { AddPicture, TicketPicture } from "./ticket-code";
import { bookingName, momentLine, placeLine } from "./ticket-facts";

/** Bites out of both sides where the ticket tears, on one of its halves. */
const torn = (edge: "0" | "100%"): CSSProperties => ({
  mask: ["0", "100%"]
    .map(
      (side) =>
        `radial-gradient(circle 9px at ${side} ${edge}, transparent 96%, black) ${side === "0" ? "left" : "right"} / 51% 100% no-repeat`,
    )
    .join(", "),
});

/** What is written small on the paper. */
const SMALL = "text-[#5a5648]";

/**
 * A booking, opened: a paper ticket as tall as what it has to say. What, when
 * and where come first, with the way there. Under the tear is what is needed
 * at a desk. Everything else about it is on the plan, behind "Edit".
 */
export function OpenedBooking({
  ticket,
  spaceKey,
  now,
  onClose,
  onEdit,
  onAddNumber,
}: {
  ticket: Ticket;
  spaceKey: string;
  now: Now | null;
  onClose: () => void;
  onEdit: () => void;
  /** Goes to where the plan's booking is filled in. */
  onAddNumber: () => void;
}) {
  const { plan, picture, who, directions } = ticket;
  const code = plan.confirmation?.trim();
  const own = usePhoto(spaceKey, plan.id, picture, "ticket");
  const top = useRef<HTMLElement>(null);

  // Whoever has the page read aloud, or uses it by keyboard, starts at the
  // top. A dialog that is about to open looks for the attribute instead.
  useEffect(() => {
    top.current?.setAttribute("autofocus", "");
    top.current?.focus({ preventScroll: true });
  }, []);

  const place = placeLine(plan, now);
  return (
    <article
      ref={top}
      tabIndex={-1}
      aria-labelledby="opened-booking"
      className="relative outline-none"
    >
      <div className="sticky top-0 z-20 h-0">
        <div className="absolute top-2.5 right-2.5 flex gap-2.5">
          <button
            type="button"
            className="press h-11 cursor-pointer rounded-[16px] bg-white/95 px-4 text-base font-extrabold"
            onClick={onEdit}
          >
            Edit
          </button>
          <button
            type="button"
            aria-label="Close"
            className="press grid size-11 cursor-pointer place-items-center rounded-[16px] bg-white/95"
            onClick={onClose}
          >
            <X className="size-5.5" strokeWidth={2.4} aria-hidden />
          </button>
        </div>
      </div>
      <div className="bg-[#fdf6e6]" style={torn("100%")}>
        {own.shown ? (
          // A scanner reads it from here, so it is as large as it goes.
          <div className="flex justify-center bg-white px-4.5 pt-16 pb-4">
            <TicketPicture src={own.shown} busy={own.busy} />
          </div>
        ) : (
          <Scenery ticket={ticket} />
        )}
        <div className="px-4.5 pt-4 pb-4.5">
          <h2
            id="opened-booking"
            className="as-typed font-display text-3xl leading-8.5 text-balance break-words"
          >
            {bookingName(plan)}
          </h2>
          <p className="as-typed mt-1.5 text-lg leading-6 font-extrabold">
            {momentLine(plan, now)}
          </p>
          {place && (
            <p
              className={`as-typed mt-0.5 text-[15.5px] leading-5.5 break-words select-text ${SMALL}`}
            >
              {place}
            </p>
          )}
          {(directions || plan.phone) && (
            <div className="mt-3.5 flex gap-2.25">
              {directions && (
                <a
                  href={directions}
                  target="_blank"
                  rel="noreferrer"
                  className={`${WAY} flex-[1.36] bg-foreground text-background`}
                >
                  <TurnSign /> Directions
                </a>
              )}
              {plan.phone && (
                <a
                  href={`tel:${plan.phone}`}
                  className={`${WAY} flex-1 bg-[#efe4cb] text-[#2c2a7d]`}
                >
                  <Phone className="size-4.5 shrink-0" aria-hidden /> Call
                </a>
              )}
            </div>
          )}
        </div>
      </div>
      <div
        className="relative -mt-px bg-[#fdf6e6] px-4.5 pt-1 pb-2"
        style={torn("0")}
      >
        <span
          aria-hidden
          className="absolute inset-x-3 top-0 border-t-2 border-dashed border-[#cbb48c]"
        />
        <ul className="divide-y divide-[#eadfc6]">
          {code ? (
            <li>
              <BookingNumber code={code} />
            </li>
          ) : (
            !own.shown && (
              <li>
                <button
                  type="button"
                  className={LEADS_ON}
                  onClick={onAddNumber}
                >
                  Add the booking number
                </button>
              </li>
            )
          )}
          <Facts plan={plan} who={who} now={now} spaceKey={spaceKey} />
          <OpenTheBooking url={plan.url} />
        </ul>
        <div className={`flex ${SMALL}`}>
          {own.shown ? (
            <button
              type="button"
              disabled={own.busy}
              className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px] font-bold"
              onClick={own.takeOff}
            >
              <Camera className="size-4.5" aria-hidden />
              Take the picture off
            </button>
          ) : (
            <AddPicture busy={own.busy} onPick={own.add} />
          )}
        </div>
        {own.problem && (
          <p role="alert" className="pb-2 text-sm text-destructive">
            {own.problem}
          </p>
        )}
      </div>
    </article>
  );
}

/** Where it is, in the light of its hour. */
function Scenery({ ticket: { plan, scene } }: { ticket: Ticket }) {
  const { phone } = sceneFiles(scene, lightAt(plan.start_time ?? "12:00"));
  return (
    <div aria-hidden className="relative h-37.5 overflow-hidden">
      {/* The horizon, 300 of 844 down the picture, sits low in the strip. */}
      {/* biome-ignore lint/performance/noImgElement: already the right size, and kept for offline as it is */}
      <img
        src={phone}
        alt=""
        draggable={false}
        className="absolute top-[78%] left-0 w-full -translate-y-[35.5%]"
      />
      <PlanStand
        plan={plan}
        className="absolute bottom-2 left-1/2 h-[88%] max-w-36 -translate-x-1/2 drop-shadow-[0_6px_5px_rgb(44_40_60/0.3)]"
      />
    </div>
  );
}

const WAY =
  "press flex min-h-13 cursor-pointer items-center justify-center gap-2.5 rounded-[17px] px-3 text-base font-extrabold max-[359px]:gap-1.5 max-[359px]:px-2 max-[359px]:text-sm";

/** The road sign for a turn, which maps use for the way somewhere. */
const TurnSign = () => (
  <svg
    viewBox="0 0 24 24"
    className="size-5 shrink-0"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M10.6 2.6a2 2 0 0 1 2.8 0l8 8a2 2 0 0 1 0 2.8l-8 8a2 2 0 0 1-2.8 0l-8-8a2 2 0 0 1 0-2.8z" />
    <path d="M9 15v-2a2 2 0 0 1 2-2h4.5M13 8.5l2.5 2.5-2.5 2.5" />
  </svg>
);

/** A line that goes somewhere else. */
const LEADS_ON =
  "press flex min-h-12 w-full cursor-pointer items-center justify-between gap-3 py-2 text-left text-base font-extrabold text-[#2c2a7d]";

/** Whether an address is only somebody's front page: "https://example.com/". */
const isFrontPage = (url: URL) => url.pathname === "/" && !url.search;

/** Back to where it was booked, which knows everything else about it. */
function OpenTheBooking({ url }: { url: string | null }) {
  const page =
    url && /^https?:/i.test(url) && URL.canParse(url) ? new URL(url) : null;
  if (!page) return null;
  return (
    <li>
      <a href={page.href} target="_blank" rel="noreferrer" className={LEADS_ON}>
        {isFrontPage(page) ? "Website" : "Open the booking"}
        <ArrowUpRight
          className="size-5 shrink-0"
          strokeWidth={2.2}
          aria-hidden
        />
      </a>
    </li>
  );
}

/** What it says besides, a line each, and only what is new. */
function Facts({
  plan,
  who,
  now,
  spaceKey,
}: {
  plan: Activity;
  who: string[];
  now: Now | null;
  spaceKey: string;
}): ReactNode {
  return openedFacts(plan, who, now).map(({ kind, text }) => (
    <li
      key={kind}
      data-pressing={kind === "cancel" || undefined}
      className="as-typed flex min-h-12 items-center gap-3 py-2.5 text-base leading-5.5 font-semibold data-pressing:-mx-2.5 data-pressing:my-1 data-pressing:rounded-xl data-pressing:border-0 data-pressing:bg-[#f9dd92] data-pressing:px-2.5 data-pressing:font-extrabold"
    >
      <span className="min-w-0 flex-1 break-words whitespace-pre-line select-text">
        {text}
      </span>
      {kind === "entry" && <InHand plan={plan} spaceKey={spaceKey} />}
    </li>
  ));
}

/** Ticks off that what it takes to get in is in the bag. */
function InHand({ plan, spaceKey }: { plan: Activity; spaceKey: string }) {
  const [pending, startTransition] = useTransition();
  const ready = plan.entry_ready;
  return (
    <button
      type="button"
      aria-pressed={ready}
      aria-label={`Have it ready: ${plan.entry}`}
      disabled={pending}
      className="press -my-2 -mr-2 grid size-11 shrink-0 cursor-pointer place-items-center"
      onClick={() =>
        startTransition(async () => {
          await saved(() => setEntryReady(spaceKey, plan.id, !ready));
        })
      }
    >
      <span
        className={`grid size-6.5 place-items-center rounded-full border-2 ${pending ? "opacity-60" : ""} ${ready ? "border-brand bg-brand text-white" : "border-foreground/40"}`}
      >
        {ready && <Check className="size-4" strokeWidth={3} aria-hidden />}
      </span>
    </button>
  );
}
