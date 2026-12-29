"use client";

import {
  Armchair,
  Check,
  ChevronDown,
  ChevronRight,
  CreditCard,
  DoorClosed,
  IdCard,
  Link as LinkIcon,
  type LucideIcon,
  Pencil,
  Phone,
  Users,
  X,
} from "lucide-react";
import Link from "next/link";
import {
  type ReactNode,
  type RefObject,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { saved } from "@/components/save-failed";
import type { Now } from "@/components/use-now";
import { setEntryReady } from "@/features/itinerary/actions";
import { directionsLink } from "@/features/itinerary/maps";
import { tripHref } from "@/features/navigation/trip-views";
import { usePhoto } from "@/features/photos/photo-buttons";
import { lightAt, sceneFiles } from "@/features/pictures/scene-files";
import type { Activity } from "@/lib/database.types";
import { type BookingState, saveBooking } from "./actions";
import { BookingNumber } from "./booking-number";
import type { Ticket } from "./booking-ticket";
import { isBooking } from "./bookings";
import { type FactKind, openedFacts } from "./opened-facts";
import { PlanStand } from "./plan-stand";
import { AddPicture, NumberForm, TicketPicture } from "./ticket-code";
import { bookingName, momentLine, placeLine } from "./ticket-facts";

/** What was just done, and the way back. */
type Done = { text: string; undo: () => void };

const DONE_MS = 7000;
/** Lines in the deep indigo of the area, on its palest tint. */
const SOFT = "bg-[#ebe9f7] text-[#2c2a7d] hover:bg-[#e0ddf2]";

/**
 * A booking as it is held out at a door or a desk: the code or the number as
 * large as it goes, on white, with where to be and when under it. Everything
 * else that is known is one scroll further.
 */
export function OpenedBooking({
  ticket,
  spaceKey,
  tripId,
  now,
  draft,
  onDraft,
  onClose,
  onEdit,
}: {
  ticket: Ticket;
  spaceKey: string;
  tripId: string;
  now: Now | null;
  /** A booking number typed before and not saved. */
  draft: string;
  onDraft: (typed: string) => void;
  onClose: () => void;
  onEdit: () => void;
}) {
  const { plan, picture, who } = ticket;
  const { confirmation: code } = plan;
  const booked = isBooking(plan);
  const own = usePhoto(spaceKey, plan.id, picture, "ticket");
  const [adding, setAdding] = useState(false);
  const [done, setDone] = useState<Done | null>(null);
  const [saving, startSaving] = useTransition();
  const top = useRef<HTMLElement>(null);
  const middle = useRef<HTMLDivElement>(null);
  const shown = useRef<HTMLDivElement>(null);
  const more = useRef<HTMLDivElement>(null);
  const passed = usePassed(shown);

  // Whoever has the page read aloud, or uses it by keyboard, starts at the
  // top. A dialog that is about to open looks for the attribute instead.
  useEffect(() => {
    top.current?.setAttribute("autofocus", "");
    top.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    if (!done) return;
    const hide = setTimeout(() => setDone(null), DONE_MS);
    return () => clearTimeout(hide);
  }, [done]);

  const before: BookingState = { status: plan.status, confirmation: code };
  const save = (change: BookingState, text: string) =>
    startSaving(async () => {
      if (!(await saved(() => saveBooking(spaceKey, plan.id, change)))) return;
      setAdding(false);
      setDone({
        text,
        undo: () =>
          startSaving(async () => {
            await saved(() => saveBooking(spaceKey, plan.id, before));
          }),
      });
    });
  // With nothing to hold out there is nothing to give the screen to.
  const holdsOut = Boolean(code || own.shown || !booked);
  const typing = { draft, onDraft, saving };
  const addPicture = (file: File) => {
    setDone(null);
    middle.current?.scrollIntoView({ block: "center" });
    own.add(file);
  };
  const place = placeLine(plan, now);
  const facts = openedFacts(plan, who);

  return (
    <article
      ref={top}
      tabIndex={-1}
      aria-labelledby="opened-booking"
      className="relative outline-none"
    >
      <TopBar shown={passed} onClose={onClose}>
        {code ? (
          <BookingNumber code={code} size="line" />
        ) : (
          <span className="as-typed line-clamp-1 text-lg font-extrabold">
            {bookingName(plan)}
          </span>
        )}
      </TopBar>
      <div className={`flex flex-col ${holdsOut ? "max-sm:min-h-dvh" : ""}`}>
        <Strip ticket={ticket} />
        <div
          ref={middle}
          className={`@container flex flex-1 flex-col items-center justify-center gap-1.5 px-5 ${holdsOut ? "py-6" : "py-3"}`}
        >
          {own.shown && <TicketPicture src={own.shown} busy={own.busy} />}
          {/* What the bar at the top takes over once it has scrolled away. */}
          <div ref={shown} className="flex max-w-full flex-col items-center">
            {code && !own.shown && (
              <p className="mb-1.5 text-[15px] font-semibold text-muted-foreground">
                Booking number
              </p>
            )}
            {code && (
              <BookingNumber code={code} size={own.shown ? "line" : "fill"} />
            )}
          </div>
          {!booked && (
            <>
              <p className="font-display text-3xl leading-9">Not booked yet</p>
              <NumberForm
                {...typing}
                button="It’s booked"
                optional
                onSave={(confirmation) =>
                  save({ status: "booked", confirmation }, "Booked")
                }
              />
            </>
          )}
          {booked && !code && adding && (
            <NumberForm
              {...typing}
              button="Save"
              onSave={(confirmation) =>
                save({ status: plan.status, confirmation }, "Number added")
              }
            />
          )}
          {own.problem && (
            <p role="alert" className="text-center text-sm text-destructive">
              {own.problem}
            </p>
          )}
        </div>
        <header className="px-5">
          <h2
            id="opened-booking"
            className="as-typed font-display text-4xl leading-10 break-words sm:text-3xl sm:leading-9"
          >
            {bookingName(plan)}
          </h2>
          <p className="as-typed mt-1 text-xl leading-7 font-extrabold">
            {momentLine(plan, now)}
          </p>
          {place && (
            <p className="as-typed mt-0.5 text-[15.5px] leading-5.5 break-words text-muted-foreground select-text">
              {place}
            </p>
          )}
        </header>
        <WaysThere plan={plan} findOnMap={ticket.findOnMap} />
        {holdsOut && (
          <button
            type="button"
            aria-label="Show the rest"
            className={`mx-auto mt-1 mb-[env(safe-area-inset-bottom)] grid size-11 cursor-pointer place-items-center text-muted-foreground transition-opacity motion-reduce:transition-none sm:hidden ${passed ? "opacity-0" : ""}`}
            onClick={() =>
              more.current?.scrollIntoView({ block: "end", behavior: "smooth" })
            }
          >
            <ChevronDown className="size-6" aria-hidden />
          </button>
        )}
      </div>
      <div
        ref={more}
        className="px-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))]"
      >
        {facts.length > 0 && (
          <ul className="mb-4">
            {facts.map(({ kind, text }) => (
              <li
                key={kind}
                className="as-typed flex min-h-14.5 items-center gap-4.5 border-b border-line py-3 text-base leading-5.5 font-semibold last:border-b-0"
              >
                <FactPicture kind={kind} plan={plan} />
                <span className="min-w-0 flex-1 break-words whitespace-pre-line select-text">
                  {text}
                </span>
                {kind === "entry" && <InHand plan={plan} spaceKey={spaceKey} />}
              </li>
            ))}
          </ul>
        )}
        <Link
          href={tripHref(spaceKey, tripId, {
            look: "calendar",
            days: 1,
            day: plan.day,
          })}
          className={`press flex min-h-14.5 items-center justify-between rounded-[19px] px-4.5 text-base font-extrabold ${SOFT}`}
        >
          See it in the day
          <ChevronRight className="size-5" strokeWidth={2.4} aria-hidden />
        </Link>
        <div className="mt-1 flex flex-wrap justify-center gap-x-5">
          <Quiet onClick={onEdit}>Edit</Quiet>
          {booked && !code && !adding && (
            <Quiet
              onClick={() => {
                setAdding(true);
                middle.current?.scrollIntoView({ block: "center" });
              }}
            >
              Add the number
            </Quiet>
          )}
          {!own.shown ? (
            <AddPicture busy={own.busy} onPick={addPicture} />
          ) : (
            <Quiet
              disabled={own.busy}
              onClick={() => {
                // Says so itself, with Undo.
                setDone(null);
                own.takeOff();
              }}
            >
              Take the picture off
            </Quiet>
          )}
        </div>
      </div>
      {done && (
        <div className="pointer-events-none sticky bottom-[calc(1rem+env(safe-area-inset-bottom))] z-10 flex justify-center px-4">
          <output className="as-typed pointer-events-auto flex items-center gap-3 rounded-[1.75rem] bg-foreground py-1.5 pr-1.5 pl-4 text-sm font-medium text-background shadow-lg">
            {done.text}
            <button
              type="button"
              className="min-h-9 cursor-pointer rounded-full bg-background/15 px-3.5 font-semibold hover:bg-background/25"
              onClick={() => {
                setDone(null);
                done.undo();
              }}
            >
              Undo
            </button>
          </output>
        </div>
      )}
    </article>
  );
}

/** Whether something has been scrolled up out of sight, under the bar. */
function usePassed(part: RefObject<HTMLElement | null>): boolean {
  const [passed, setPassed] = useState(false);
  useEffect(() => {
    const element = part.current;
    const dialog = element?.closest("dialog");
    if (!element || !dialog) return;
    const watch = new IntersectionObserver(
      ([{ isIntersecting, boundingClientRect, rootBounds }]) =>
        setPassed(
          !isIntersecting && boundingClientRect.top < (rootBounds?.top ?? 0),
        ),
      // It leaves as the bar's own number comes to stand where it was.
      { root: dialog, rootMargin: "-48px 0px 0px" },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, [part]);
  return passed;
}

/** The way out, always in reach, and the number once it has scrolled away. */
function TopBar({
  shown,
  onClose,
  children,
}: {
  shown: boolean;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <div className="sticky top-0 z-20 h-0">
      <div
        inert={!shown}
        className={`absolute inset-x-0 top-0 flex h-[calc(4.25rem+env(safe-area-inset-top))] items-center justify-center border-b-2 border-dashed border-[#cfcfda] bg-white px-16 pt-[env(safe-area-inset-top)] transition-opacity duration-150 motion-reduce:transition-none ${shown ? "" : "pointer-events-none opacity-0"}`}
      >
        {children}
      </div>
      <button
        type="button"
        aria-label="Close"
        className="press absolute top-[calc(0.75rem+env(safe-area-inset-top))] left-3 grid size-11.5 cursor-pointer place-items-center rounded-[17px] bg-white/95 text-foreground sm:right-3 sm:left-auto"
        onClick={onClose}
      >
        <X className="size-5.5" strokeWidth={2.4} aria-hidden />
      </button>
    </div>
  );
}

/** Where it is, in the light of its hour, down to where the ticket tears. */
function Strip({ ticket: { plan, scene } }: { ticket: Ticket }) {
  const { phone } = sceneFiles(scene, lightAt(plan.start_time ?? "12:00"));
  return (
    <div className="relative shrink-0 overflow-x-clip" aria-hidden>
      <div className="relative h-[calc(clamp(7rem,23dvh,12.25rem)+env(safe-area-inset-top))] overflow-hidden sm:h-38">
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
          className="absolute bottom-2 left-1/2 h-[calc(88%-env(safe-area-inset-top))] max-w-44 -translate-x-1/2 drop-shadow-[0_6px_5px_rgb(44_40_60/0.3)]"
        />
      </div>
      <div className="h-0 border-t-2 border-dashed border-[#cfcfda]" />
      <span className="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-[#d9dae4]" />
      <span className="absolute -right-2.5 -bottom-2.5 size-5 rounded-full bg-[#d9dae4]" />
    </div>
  );
}

const WAY =
  "press flex min-h-14.5 cursor-pointer items-center justify-center gap-2.5 rounded-[19px] px-3 text-base font-extrabold max-[359px]:gap-1.5 max-[359px]:px-2 max-[359px]:text-sm";

/** Getting there, calling and its page: only what leads somewhere. */
function WaysThere({
  plan,
  findOnMap,
}: {
  plan: Activity;
  findOnMap: string | null;
}) {
  const web = plan.url && /^https?:/i.test(plan.url) ? plan.url : null;
  if (!findOnMap && !plan.phone && !web) return null;
  return (
    <div className="mt-6 flex gap-2.25 px-3.5 pb-1 sm:mt-4 sm:px-5 sm:pb-3">
      {findOnMap && (
        <a
          href={directionsLink(null, findOnMap, plan.travel_mode ?? undefined)}
          target="_blank"
          rel="noreferrer"
          className={`${WAY} flex-[1.36] bg-foreground text-background`}
        >
          <TurnSign /> Directions
        </a>
      )}
      {plan.phone && (
        <a href={`tel:${plan.phone}`} className={`${WAY} flex-1 ${SOFT}`}>
          <Phone className="size-4.5 shrink-0" aria-hidden /> Call
        </a>
      )}
      {web && (
        <a
          href={web}
          target="_blank"
          rel="noreferrer"
          className={`${WAY} flex-1 ${SOFT}`}
        >
          <LinkIcon className="size-4.5 shrink-0" aria-hidden /> Link
        </a>
      )}
    </div>
  );
}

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

const PICTURES: Record<FactKind, [LucideIcon, string]> = {
  who: [Users, "For"],
  spot: [Armchair, "Place"],
  entry: [IdCard, "To get in"],
  note: [Pencil, "Note"],
  cost: [CreditCard, "Cost"],
};

function FactPicture({ kind, plan }: { kind: FactKind; plan: Activity }) {
  const [Picture, name] = PICTURES[kind];
  const Shown =
    kind === "spot" && plan.category === "lodging" ? DoorClosed : Picture;
  return (
    <>
      <Shown
        className="size-5 shrink-0 text-[#2c2a7d]"
        strokeWidth={2}
        aria-hidden
      />
      <span className="sr-only">{name}:</span>
    </>
  );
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

function Quiet({
  onClick,
  disabled,
  children,
}: {
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      disabled={disabled}
      className="min-h-11 cursor-pointer text-[15px] font-bold text-foreground/80 hover:text-foreground"
      onClick={onClick}
    >
      {children}
    </button>
  );
}
