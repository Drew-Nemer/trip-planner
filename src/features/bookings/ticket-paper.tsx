import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Bites out of the top and bottom edge, where the stub tears off. */
const TORN =
  "radial-gradient(circle 7px at calc(100% - var(--stub)) 0, transparent 96%, black) top / 100% 51% no-repeat, radial-gradient(circle 7px at calc(100% - var(--stub)) 100%, transparent 96%, black) bottom / 100% 51% no-repeat";

/**
 * A ticket: cream paper with a stub that tears off along a dashed line. It is
 * the shape of a booking wherever one is shown, always inside something that
 * can be tapped. The stub holds the code or the number. Beside its opened
 * booking, on a computer, it is outlined.
 */
export function TicketPaper({
  stub,
  className,
  children,
}: {
  stub: ReactNode;
  className?: string;
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "relative flex h-full w-full items-stretch [--stub:4.125rem] lg:[--stub:5.5rem]",
        className,
      )}
    >
      <span
        aria-hidden
        className="absolute inset-0 drop-shadow-[0_7px_9px_rgb(44_40_60/0.26)] lg:group-data-opened/ticket:[filter:drop-shadow(2px_0_0_var(--foreground))_drop-shadow(-2px_0_0_var(--foreground))_drop-shadow(0_2px_0_var(--foreground))_drop-shadow(0_-2px_0_var(--foreground))]"
      >
        <span
          className="block size-full rounded-[17px] bg-[#fdf6e6]"
          style={{ mask: TORN }}
        />
      </span>
      {children}
      <span className="relative my-3 grid w-(--stub) shrink-0 place-items-center border-l-2 border-dashed border-[#d6c49c] px-1.5">
        {stub}
      </span>
    </span>
  );
}
