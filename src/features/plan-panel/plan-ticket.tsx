import { Check, ChevronRight } from "lucide-react";
import Image from "next/image";
import { cancelBy } from "@/features/itinerary/cancel-by";
import { gotWords } from "@/features/itinerary/in-hand";
import { OBJECTS } from "@/features/pictures/set";
import type { Stamp } from "@/lib/clock";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";

const PAPER = "#fdf6e6";
/** Paper with a bite out of its two corners on one side, where it tears. */
const torn = (side: "0" | "100%") => ({
  background: `radial-gradient(circle at ${side} 0, transparent 7px, ${PAPER} 7.5px) top / 100% 51% no-repeat, radial-gradient(circle at ${side} 100%, transparent 7px, ${PAPER} 7.5px) bottom / 100% 51% no-repeat`,
});

export type TicketWords = { title: string; detail: string | null };

/**
 * What the front of the ticket says, or null when there is nothing booked and
 * nothing needed to get in. While it is still to come, that is what someone
 * at a door or a desk asks for.
 */
export function ticketWords(
  plan: Activity,
  over: boolean,
  now: Stamp | null,
): TicketWords | null {
  const { entry, confirmation, status, phone, url } = plan;
  const booked = status === "booked" || Boolean(confirmation);
  if (!entry && !booked && !phone && !url) return null;
  // "Coach 5, seats 12A and 12B" is a coach, and which seats in it.
  const [first, ...rest] = (entry ?? "").split(/,\s+/);
  const seats = rest.join(", ");
  const cancel =
    !over && now && plan.cancel_day
      ? cancelBy(status, { day: plan.cancel_day, time: plan.cancel_time }, now)
      : null;
  const detail = [
    seats && seats[0].toUpperCase() + seats.slice(1),
    !over && confirmation,
    // What can still be decided goes before what is merely good to know.
    cancel?.text ??
      (plan.end_time &&
      plan.category !== "travel" &&
      plan.category !== "lodging"
        ? `until ${formatTime(plan.end_time)}`
        : null),
  ].filter(Boolean) as string[];
  return {
    title: first || (booked ? "Booked" : phone ? "Phone" : "Website"),
    detail:
      detail.length > 0
        ? detail.join(", ").replace(/^./, (letter) => letter.toUpperCase())
        : (phone ?? null),
  };
}

/** The booking as a paper ticket. A tap opens it. */
export function PlanTicket({
  words,
  toGet,
  onOpen,
  onHave,
}: {
  words: TicketWords;
  /** The ticket or pass is not in hand yet. */
  toGet: boolean;
  onOpen: () => void;
  onHave: () => void;
}) {
  return (
    <div className="mt-4 flex h-16 items-center drop-shadow-[0_6px_8px_rgb(90_70_40/0.22)]">
      <button
        type="button"
        aria-label={`${words.title}${words.detail ? `, ${words.detail}` : ""}. Open the booking`}
        className="flex h-16 min-w-0 flex-1 cursor-pointer items-center gap-3 rounded-l-2xl pr-3 pl-3 text-left"
        style={torn("100%")}
        onClick={onOpen}
      >
        <Image
          src={OBJECTS.outing}
          alt=""
          unoptimized
          className="size-11 shrink-0 object-contain"
        />
        <span className="min-w-0 flex-1">
          <b className="as-typed block truncate text-base leading-5 font-extrabold">
            {words.title}
          </b>
          {toGet ? (
            <span className="block text-[13.5px] leading-[18px] font-bold text-[var(--to-pack-ink,#b3270f)]">
              Still to get
            </span>
          ) : (
            words.detail && (
              <span className="as-typed block truncate text-[13.5px] leading-[18px] font-semibold text-[#57534a]">
                {words.detail}
              </span>
            )
          )}
        </span>
      </button>
      <span
        aria-hidden
        className="z-10 -mx-px h-11 w-0 border-l-2 border-dashed border-[#d8c7a2]"
      />
      <button
        type="button"
        aria-label={
          toGet
            ? `${gotWords(words.title)}: ${words.title}`
            : "Open the booking"
        }
        // The whole ticket already opens it, for anyone not using a finger.
        tabIndex={toGet ? 0 : -1}
        aria-hidden={!toGet || undefined}
        className={`grid h-16 shrink-0 cursor-pointer place-items-center rounded-r-2xl ${toGet ? "min-w-[86px] px-3" : "w-[52px]"}`}
        style={torn("0")}
        onClick={toGet ? onHave : onOpen}
      >
        {toGet ? (
          <span className="flex items-center gap-1 text-sm font-extrabold whitespace-nowrap text-[#0f5e57]">
            <Check className="size-4" strokeWidth={3} aria-hidden />{" "}
            {gotWords(words.title)}
          </span>
        ) : (
          <ChevronRight className="size-5" strokeWidth={2.4} aria-hidden />
        )}
      </button>
    </div>
  );
}
