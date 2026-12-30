"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { numberGroups } from "./ticket-facts";

/**
 * The booking number, on one line of an opened ticket, in groups that are
 * easy to read out. A tap anywhere on the line copies it. A long one takes a
 * line of its own.
 */
export function BookingNumber({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  const shown = numberGroups(code).join(" ");
  const Sign = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={`Booking number ${shown}, tap to copy`}
      className="press flex min-h-12 w-full cursor-pointer flex-wrap items-center gap-x-3 py-2.5 text-left"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(code.trim());
        } catch {
          // Nothing was copied, so nothing says it was.
          return;
        }
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      <span className="text-[15.5px] leading-6 font-semibold text-[#5a5648]">
        {copied ? "Copied" : "Booking number"}
      </span>
      <span className="ml-auto flex min-w-0 items-center gap-2.5">
        <span className="as-typed min-w-0 text-right text-[17px] leading-6 font-extrabold tracking-wide break-words">
          {shown}
        </span>
        <Sign
          className={`size-4.5 shrink-0 ${copied ? "text-brand" : "text-[#5a5648]"}`}
          strokeWidth={2}
          aria-hidden
        />
      </span>
      <output className="sr-only">{copied ? "Copied" : ""}</output>
    </button>
  );
}
