"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useRef,
  useState,
} from "react";
import { hasClosed, useModal } from "@/components/use-modal";
import type { Now } from "@/components/use-now";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { Ticket } from "./booking-ticket";
import { isBooking } from "./bookings";
import { OpenedBooking } from "./opened-booking";

const OpenedContext = createContext<{
  opened: string | null;
  open: (planId: string) => void;
} | null>(null);

/** Opens a booking, large enough to hold out at a desk, when it is tapped. */
export function OpenBooking({
  id,
  className,
  tour,
  children,
}: {
  id: string;
  className: string;
  /** What the guide points at it by. */
  tour?: string;
  children: ReactNode;
}) {
  const host = useContext(OpenedContext);
  if (!host) throw new Error("Bookings are opened outside BookingHost");
  return (
    <button
      type="button"
      aria-haspopup="dialog"
      data-open-booking={id}
      data-tour={tour}
      data-opened={host.opened === id || undefined}
      className={`group/ticket ${className}`}
      onClick={() => host.open(id)}
    >
      {children}
    </button>
  );
}

/**
 * On a computer the tickets stay in view beside the opened one, so tapping
 * another goes straight to it. Behind an open dialog nothing can be hit, so
 * it is found by where it is.
 */
function bookingUnder(x: number, y: number): string | null {
  if (!window.matchMedia("(min-width: 64rem)").matches) return null;
  const under = [
    ...document.querySelectorAll<HTMLElement>("[data-open-booking]"),
  ].find((element) => {
    const box = element.getBoundingClientRect();
    return x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
  });
  return under?.dataset.openBooking ?? null;
}

/**
 * Holds the page's one opened booking: the whole screen of a phone, a panel
 * down the right side of a computer.
 */
export function BookingHost({
  tickets,
  spaceKey,
  tripId,
  now,
  children,
}: {
  /** Everything that can be opened, booked or not. */
  tickets: Ticket[];
  spaceKey: string;
  tripId: string;
  now: Now | null;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  // A number typed and not saved is still there when it is opened again.
  const drafts = useRef(new Map<string, string>());
  const openPlan = useOpenPlan();
  // One that somebody else has just deleted closes with it.
  const ticket = tickets.find(({ plan }) => plan.id === opened);
  const dialog = useModal(Boolean(ticket));
  const close = () => dialog.current?.close();
  const host = useMemo(
    () => ({
      opened,
      open: (planId: string) => {
        const { plan, picture } =
          tickets.find((one) => one.plan.id === planId) ?? {};
        // A ticket is there to be held out. What isn't booked opens as the
        // plan it is, like anywhere else, and so does a stay, which has a page
        // of its own, unless there is a picture of its code to show.
        const isTicket =
          plan && (picture || (isBooking(plan) && plan.category !== "lodging"));
        setOpened(isTicket ? planId : null);
        if (!isTicket) openPlan(planId);
      },
    }),
    [opened, openPlan, tickets],
  );

  return (
    <OpenedContext value={host}>
      {children}
      {ticket && (
        // biome-ignore lint/a11y/useKeyWithClickEvents: the click only closes on the backdrop; Escape closes a dialog natively
        <dialog
          ref={dialog}
          aria-labelledby="opened-booking"
          className="[--frame-bottom:env(safe-area-inset-bottom)] m-0 h-dvh max-h-none w-full max-w-none animate-[plan-panel-in_180ms_ease-out] overflow-x-hidden overflow-y-auto overscroll-contain bg-white p-0 text-foreground motion-reduce:animate-none sm:m-auto sm:h-fit sm:max-h-[calc(100dvh-2rem)] sm:w-95 sm:rounded-3xl sm:shadow-[0_26px_44px_-16px_rgb(34_58_74/0.6)] lg:mt-[calc(var(--frame-top)+0.625rem)] lg:mr-3 lg:mb-auto lg:h-[calc(100dvh-var(--frame-top)-1.25rem)] lg:max-h-none backdrop:bg-[rgb(214_226_233/0.55)] backdrop:backdrop-blur-[3px] lg:backdrop:bg-transparent lg:backdrop:backdrop-blur-none"
          onClose={(event) => {
            if (!hasClosed(event)) return;
            setOpened(null);
            // Booking something draws it anew, and the browser then can't
            // find what the keyboard came from.
            if (document.activeElement === document.body) {
              document
                .querySelector<HTMLElement>(
                  `[data-open-booking="${ticket.plan.id}"]`,
                )
                ?.focus({ preventScroll: true });
            }
          }}
          onClick={(event) => {
            // A click on the dialog element itself is a click on the backdrop.
            if (event.target !== dialog.current) return;
            const other = bookingUnder(event.clientX, event.clientY);
            if (other) host.open(other);
            else close();
          }}
        >
          <OpenedBooking
            key={ticket.plan.id}
            ticket={ticket}
            spaceKey={spaceKey}
            tripId={tripId}
            now={now}
            draft={drafts.current.get(ticket.plan.id) ?? ""}
            onDraft={(typed) => drafts.current.set(ticket.plan.id, typed)}
            onClose={close}
            onEdit={() => {
              close();
              openPlan(ticket.plan.id, "edit");
            }}
          />
        </dialog>
      )}
    </OpenedContext>
  );
}
