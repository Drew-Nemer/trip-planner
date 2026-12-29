import type { ReactNode } from "react";

/**
 * Bookings before the first one: the outline of a blank ticket, lying in the
 * scenery, and the quickest way to fill it. Nights with no bed are already
 * worth showing, so where there are some they take the ticket's place.
 */
export function NothingBooked({
  paste,
  children,
}: {
  /** The button that turns a confirmation into a ticket. */
  paste: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div
      className={`flex flex-col gap-6 ${children ? "" : "min-h-[calc(100dvh-var(--frame-top)-var(--frame-bottom)-2.75rem)] md:min-h-[calc(100dvh-var(--frame-top)-3.25rem)] md:flex-row md:items-end md:gap-16 md:pb-28 md:pl-20"}`}
    >
      <header className={`pt-2 text-center ${children ? "" : "md:text-left"}`}>
        <h2 className="title-page text-[2.125rem] leading-9.5 md:text-[3.25rem] md:leading-14">
          No tickets yet
        </h2>
        <p className="mt-1 text-base font-semibold text-balance md:text-lg">
          Paste a confirmation and it turns into one.
        </p>
        {!children && <div className="mt-5 hidden md:block">{paste}</div>}
      </header>
      {children ?? (
        <div className="flex flex-1 items-center justify-center pt-16 md:pt-0">
          <BlankTicket />
        </div>
      )}
      <div className={`flex justify-center ${children ? "" : "md:hidden"}`}>
        {paste}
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
