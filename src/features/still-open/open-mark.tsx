import { cn } from "@/lib/utils";

/**
 * A ticket with a question mark: this plan isn't booked yet, or its time isn't
 * known. It is never a button of its own. It stands inside the one that opens
 * the plan, where what is open can be filled in.
 */
export function OpenMark({
  words,
  className,
}: {
  /** What is open, for a screen reader: `StillOpen["words"]`. */
  words: string;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "relative inline-flex size-5.5 shrink-0 align-[-0.25em]",
        className,
      )}
      data-still-open
    >
      {/* Lucide's ticket (ISC), with a question mark in it. */}
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth={1.9}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        className="size-full text-[#8a4b00]"
      >
        <path
          fill="#fff8ea"
          d="M2 9a3 3 0 0 1 0 6v2a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-2a3 3 0 0 1 0-6V7a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2Z"
        />
        <path d="M10 10.2a2 2 0 1 1 2.6 1.9c-.4.2-.6.5-.6.9M12 15.3h.01" />
      </svg>
      <span className="sr-only">
        , {words[0].toLowerCase() + words.slice(1)}
      </span>
    </span>
  );
}
