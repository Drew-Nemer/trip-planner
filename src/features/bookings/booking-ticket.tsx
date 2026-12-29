import { ArrowRight } from "lucide-react";
import type { Now } from "@/components/use-now";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Scene } from "@/features/pictures/scenery";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity, Person } from "@/lib/database.types";
import { OpenBooking } from "./booking-host";
import { PlanStand } from "./plan-stand";
import {
  bookingName,
  journeyEnds,
  seatLine,
  stubLines,
  ticketLine,
  whereTo,
} from "./ticket-facts";
import { TicketPaper } from "./ticket-paper";

/** A booking with what its ticket shows besides the plan itself. */
export type Ticket = {
  plan: Activity;
  /** The address of the saved picture of the code, if there is one. */
  picture: string | null;
  /** Whose it is, when it is for one of several people. */
  whose: Pick<Person, "name" | "avatar"> | null;
  /** Everyone it is for, by name. Empty when that isn't known. */
  who: string[];
  /** What the place it is at looks like. */
  scene: Scene;
  /** The way there from wherever they are, when it can be found on a map. */
  directions: string | null;
};

const OPENS =
  "press block h-full w-full cursor-pointer rounded-[17px] text-left outline-offset-3";

/** "Theo: kayaks" is Kayaks, beside his face. */
function nameOn({ plan, whose }: Ticket): string {
  const name = bookingName(plan);
  if (!whose) return name;
  const own = name.replace(/^[^:]*:\s*/, "");
  return own ? own[0].toUpperCase() + own.slice(1) : name;
}

/** The part of an address worth a glance, unless the name says it already. */
function placeOf(plan: Activity): string | null {
  const place = plan.location?.split(",")[0].trim();
  return place &&
    !/^\d/.test(place) &&
    !plan.title.toLowerCase().includes(place.toLowerCase())
    ? place
    : null;
}

/** AM and PM a step smaller than the hour, so the hour is what is read. */
export function Times({ text }: { text: string }) {
  return text.split(/(\s[AP]M\b)/).map((part, index) =>
    index % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the parts never reorder
      <span key={index} className="text-[0.68em]">
        {part.replace(/^\s/, "\u2009")}
      </span>
    ) : (
      part
    ),
  );
}

function Face({ whose }: { whose: NonNullable<Ticket["whose"]> }) {
  return (
    <span className="absolute bottom-1 left-1.5 size-5.5 overflow-hidden rounded-full border-2 border-[#fdf6e6] bg-[#fdf6e6]">
      <CroquisFigure
        looks={[]}
        label={`For ${whose.name}`}
        crop="face"
        className="stage size-full"
        {...figureOf(whose.avatar)}
      />
    </span>
  );
}

/** The end that is shown at a desk: the code, or the number itself. */
function Stub({ ticket, large }: { ticket: Ticket; large?: boolean }) {
  const { plan, picture } = ticket;
  if (picture) {
    return (
      // Kept by the app and private, so it is not run through the resizer.
      // biome-ignore lint/performance/noImgElement: a private picture, already small
      <img
        src={picture}
        alt="The ticket’s code"
        draggable={false}
        className={`rounded-md bg-white object-contain ${large ? "size-14 lg:size-16" : "size-11 lg:size-12"}`}
      />
    );
  }
  const lines = stubLines(plan.confirmation);
  if (!lines) return <ArrowRight className="size-4.5" aria-hidden />;
  return (
    <span
      className={`as-typed text-center font-extrabold tracking-wide ${large ? "text-base leading-5.5 lg:text-lg lg:leading-6" : "text-[15px] leading-4.75"}`}
    >
      <span className="sr-only">Booking number </span>
      {lines.map((line, index) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: groups never reorder, and two can be alike
        <span key={index} className="block">
          {line}
        </span>
      ))}
    </span>
  );
}

/**
 * The name and the seats on one line. What doesn't fit is on the opened
 * ticket: a journey keeps its seats, "Train, seats 12A, 12B", and anything
 * else keeps its name.
 */
function NameAndSeats({ ticket }: { ticket: Ticket }) {
  const { plan } = ticket;
  const seats = seatLine(plan.notes);
  const small = seats && seats[0].toLowerCase() + seats.slice(1);
  const line =
    "flex h-4.75 overflow-hidden text-[14.5px] leading-4.75 font-bold text-foreground/85";
  if (small && plan.category === "travel") {
    const [ride, place] = whereTo(plan) ?? [nameOn(ticket)];
    return (
      <span className={line}>
        <span className="min-w-0 truncate">
          {ride.replace(/ to $/, "")}
          {place && <span className="sr-only"> to {place}</span>},
        </span>
        <span className="shrink-0 whitespace-pre"> {small}</span>
      </span>
    );
  }
  return (
    <span className={`${line} flex-wrap`}>
      <span className="max-w-full min-w-0 truncate">{nameOn(ticket)}</span>
      {small && <span className="shrink-0 whitespace-pre">, {small}</span>}
    </span>
  );
}

/** A booking in the list. A tap opens it. */
export function BookingTicket({
  ticket,
  now,
}: {
  ticket: Ticket;
  now: Now | null;
}) {
  const { plan, whose } = ticket;
  const line = ticketLine(plan, now);
  return (
    <OpenBooking id={plan.id} className={OPENS} tour="booking-ticket">
      <TicketPaper stub={<Stub ticket={ticket} />} className="min-h-17.5">
        <span className="relative flex w-[4.625rem] shrink-0 max-[359px]:w-14 items-end justify-center pb-1 pl-1.5">
          <PlanStand
            plan={plan}
            className="-mt-3 max-h-19 w-[4.125rem] max-[359px]:w-12"
          />
          {whose && <Face whose={whose} />}
        </span>
        <span className="as-typed relative flex min-w-0 flex-1 flex-col justify-center py-2.5 pr-1.5 pl-2">
          {line && (
            <span className="text-[19px] leading-6 font-extrabold tracking-tight text-balance max-[359px]:text-base max-[359px]:leading-5">
              <Times text={line} />
            </span>
          )}
          <NameAndSeats ticket={ticket} />
        </span>
      </TicketPaper>
    </OpenBooking>
  );
}

/** Whether a name breaks into two lines of so many letters. */
function onTwoLines(name: string, letters: number): boolean {
  const lines = [""];
  for (const word of name.split(" ")) {
    const line = `${lines[lines.length - 1]} ${word}`.trim();
    if (line.length <= letters) lines[lines.length - 1] = line;
    else lines.push(word);
  }
  return lines.length <= 2 && lines.every(({ length }) => length <= letters);
}

/** The largest type in which a name stands on two lines, no word broken. */
function nameType(name: string): string {
  if (onTwoLines(name, 10)) {
    return "font-display text-2xl leading-6.5 max-[359px]:text-lg max-[359px]:leading-5.5";
  }
  return onTwoLines(name, 12)
    ? "font-display text-xl leading-5.5 max-[359px]:text-[15px]"
    : "text-[17px] leading-5.5 font-extrabold max-[359px]:text-sm";
}

/** The one that is needed next: the same ticket, twice the size. */
export function NextTicket({
  ticket,
  now,
}: {
  ticket: Ticket;
  now: Now | null;
}) {
  const { plan, whose } = ticket;
  const to = whereTo(plan);
  const name = to?.[1] ?? nameOn(ticket);
  const ends = journeyEnds(plan);
  const line = ticketLine(plan, now);
  // For a journey the seats matter. The airport is on the opened ticket.
  const facts = [
    plan.category === "travel" ? null : placeOf(plan),
    seatLine(plan.notes),
  ].filter(Boolean);
  return (
    <OpenBooking id={plan.id} className={OPENS} tour="booking-ticket">
      <TicketPaper
        stub={<Stub ticket={ticket} large />}
        className="min-h-37.5 [--stub:4.625rem] lg:[--stub:6.25rem]"
      >
        <span className="relative flex min-w-0 flex-1 flex-col justify-between gap-2.5 pt-2.5 pr-3.5 pb-3.5 pl-4">
          <span className="flex min-w-0 flex-1 items-center gap-2">
            <span className="relative -ml-2 flex w-21.5 shrink-0 items-end self-end max-[359px]:w-14">
              <PlanStand plan={plan} className="-mt-5 max-h-24 w-full" />
              {whose && <Face whose={whose} />}
            </span>
            <span className="as-typed min-w-0 flex-1">
              <span
                className={`line-clamp-2 break-words max-[359px]:line-clamp-3 ${nameType(name)}`}
              >
                {to && <span className="sr-only">{to[0]}</span>}
                {name}
              </span>
              {facts.length > 0 && (
                <span className="mt-1 line-clamp-2 text-sm leading-4.5 font-semibold text-foreground/80">
                  {facts.join(", ")}
                </span>
              )}
            </span>
          </span>
          {ends ? (
            <span className="as-typed flex justify-between gap-3">
              {ends.map(({ at, label }, index) => (
                <span
                  key={index ? "to" : "from"}
                  className={index ? "text-right" : ""}
                >
                  <span className="block text-[22px] leading-6.5 font-extrabold whitespace-nowrap max-[359px]:text-[17px]">
                    <Times text={at} />
                  </span>
                  <span className="block text-[13.5px] leading-4.5 font-semibold text-foreground/80">
                    {label}
                  </span>
                </span>
              ))}
            </span>
          ) : (
            line && (
              <span className="as-typed text-2xl leading-7 font-extrabold max-[359px]:text-lg">
                <Times text={line} />
              </span>
            )
          )}
        </span>
      </TicketPaper>
    </OpenBooking>
  );
}
