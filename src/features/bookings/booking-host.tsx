"use client";

import {
  createContext,
  type ReactNode,
  useContext,
  useMemo,
  useState,
} from "react";
import { hasClosed, useModal } from "@/components/use-modal";
import type { Now } from "@/components/use-now";
import { areaUnder } from "@/features/navigation/area-under";
import { useOpenPlan } from "@/features/plan-panel/panel-host";
import type { Ticket } from "./booking-ticket";
import { isBooking } from "./bookings";
import { OpenedBooking } from "./opened-booking";

const OpenedContext = createContext<{
  opened: string | null;
  open: (planId: string) => void;
} | null>(null);

/** Opens a booking when it is tapped. */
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
 * Holds the page's one opened booking: a ticket between the bars of a phone,
 * and at the right side of a computer, where an opened plan is as well.
 */
export function BookingHost({
  tickets,
  spaceKey,
  now,
  children,
}: {
  /** Everything that can be opened, booked or not. */
  tickets: Ticket[];
  spaceKey: string;
  now: Now | null;
  children: ReactNode;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const openPlan = useOpenPlan();
  // One that somebody else has just deleted closes with it.
  const ticket = tickets.find(({ plan }) => plan.id === opened);
  const dialog = useModal(Boolean(ticket));
  const close = () => dialog.current?.close();
  /** Goes on to the plan it is part of, where all of it can be changed. */
  const goOn = (planId: string, view: "edit" | "booking") => {
    close();
    openPlan(planId, view);
  };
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
          className="plan-panel motion-reduce:animate-none"
          // The paper is cut where it tears, so the page shows through.
          style={{ background: "none" }}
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
            if (other) return host.open(other);
            const area = areaUnder(event);
            close();
            area?.click();
          }}
        >
          <OpenedBooking
            key={ticket.plan.id}
            ticket={ticket}
            spaceKey={spaceKey}
            now={now}
            onClose={close}
            onEdit={() => goOn(ticket.plan.id, "edit")}
            onAddNumber={() => goOn(ticket.plan.id, "booking")}
          />
        </dialog>
      )}
    </OpenedContext>
  );
}
