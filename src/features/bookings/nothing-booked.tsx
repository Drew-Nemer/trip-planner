import type { ReactNode } from "react";

/**
 * Bookings before the first one: a space for each thing a trip needs a ticket
 * for, and the quickest way to fill them at the foot of the screen. Where
 * nothing is missing, the outline of a blank ticket lies there instead.
 */
export function NothingBooked({
  ways,
  children,
}: {
  /** The buttons that find a booking or take one in. */
  ways: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="flex min-h-[calc(100dvh-var(--frame-top)-var(--frame-bottom)-2.75rem)] flex-col gap-5 md:min-h-0">
      <h2 className="title-page pt-1 text-center text-[2.125rem] leading-9.5 md:text-left md:text-[3.25rem] md:leading-14">
        No tickets yet
      </h2>
      {children ?? (
        <div className="flex flex-1 items-center justify-center py-8 md:justify-start">
          <BlankTicket />
        </div>
      )}
      <div className="mt-auto flex flex-col items-center gap-1 md:mt-4 md:items-start md:pl-23">
        {ways}
      </div>
    </div>
  );
}

const BlankTicket = () => (
  <svg
    viewBox="-2 -2 322 154"
    className="w-80.5 max-w-full -rotate-4 drop-shadow-[0_14px_12px_rgb(60_44_50/0.3)]"
    fill="none"
    stroke="#6b4634"
    strokeWidth="2.5"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path
      d="M17 0h197a9 9 0 0 0 18 0h69a17 17 0 0 1 17 17v116a17 17 0 0 1-17 17h-69a9 9 0 0 0-18 0H17a17 17 0 0 1-17-17V17A17 17 0 0 1 17 0Z"
      fill="#fdf6e6"
      fillOpacity="0.85"
      strokeDasharray="9 7"
    />
    <path d="M223 15v120" strokeDasharray="1 7.5" />
  </svg>
);
