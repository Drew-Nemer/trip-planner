import { ArrowRight } from "lucide-react";
import type { Now } from "@/components/use-now";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import type { Scene } from "@/features/pictures/scenery";
import { figureOf } from "@/features/spaces/avatar";
import type { Activity, Person } from "@/lib/database.types";
import { OpenBooking } from "./booking-host";
import { PlanStand } from "./plan-stand";
import { bookingName, seatLine, ticketLine, whereTo } from "./ticket-facts";
import { TicketPaper } from "./ticket-paper";

/** A booking with what its ticket shows besides the plan itself. */
export type Ticket = {
  plan: Activity;
  /** The address of the saved picture of the code, if there is one. */
  picture: string | null;
  /** Whose it is, when it is for one of several people. */
  whose: Pick<Person, "name" | "avatar"> | null;
  /** Who it is for, by name, when that isn't everyone. */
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

/**
 * The name and the seats: "Train, seats 12A, 12B". A long name takes more
 * lines, so it is read without opening the ticket.
 */
function NameAndSeats({ ticket }: { ticket: Ticket }) {
  const { plan } = ticket;
  const seats = seatLine(plan.notes);
  const small = seats && seats[0].toLowerCase() + seats.slice(1);
  // With seats beside it, where a journey goes is left to the opened ticket.
  const [ride, place] = (small &&
    plan.category === "travel" &&
    whereTo(plan)) || [nameOn(ticket)];
  return (
    <span className="line-clamp-3 max-[359px]:line-clamp-5 text-[14.5px] leading-4.75 font-bold text-balance break-words text-foreground/85">
      {place ? ride.replace(/ to $/, "") : ride}
      {place && <span className="sr-only"> to {place}</span>}
      {small && `, ${small}`}
    </span>
  );
}

/** A booking in the list, all of one size. A tap opens it, number and all. */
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
      <TicketPaper
        stub={<ArrowRight className="size-4.5" aria-hidden />}
        className="min-h-17.5"
      >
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
