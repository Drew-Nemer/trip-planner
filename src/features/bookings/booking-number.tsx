"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { numberGroups } from "./ticket-facts";

/** As much as fits on one line in type that reads across a desk. */
const ONE_LINE = 11;

/** A number too long for one line, broken between its groups. */
function inLines(groups: string[]): string[] {
  const whole = groups.join(" ");
  if (whole.length <= ONE_LINE) return [whole];
  const full = Math.ceil(whole.length / 2) + 1;
  const lines: string[] = [];
  for (const group of groups) {
    const last = lines.at(-1);
    if (last && last.length + group.length < full) {
      lines[lines.length - 1] = `${last} ${group}`;
    } else {
      lines.push(group);
    }
  }
  return lines;
}

/** What the copy sign takes beside the number. */
const BESIDE = "3rem";
/** How wide a character is, most of them capitals and figures. */
const EM_EACH = 0.65;

/**
 * The booking number, set as large as its place allows, in groups that are
 * easy to read out. A tap copies it.
 */
export function BookingNumber({
  code,
  size,
}: {
  code: string;
  /** "fill" is as wide as its container, which must be a size container. */
  size: "fill" | "line";
}) {
  const [copied, setCopied] = useState(false);
  const groups = numberGroups(code);
  const lines = size === "fill" ? inLines(groups) : [groups.join(" ")];
  const longest = Math.max(...lines.map(({ length }) => length));
  const Sign = copied ? Check : Copy;
  return (
    <button
      type="button"
      aria-label={`Booking number ${groups.join(" ")}, tap to copy`}
      className={`as-typed press relative inline-flex min-h-11 max-w-full cursor-pointer items-center justify-center font-extrabold ${
        size === "fill"
          ? "gap-3.5 leading-[1.12]"
          : "gap-3 text-[1.375rem] leading-7 tracking-wide"
      }`}
      style={
        size === "fill"
          ? {
              fontSize: `min(3.875rem, calc((100cqw - ${BESIDE}) / ${(longest * EM_EACH).toFixed(2)}))`,
            }
          : undefined
      }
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
      <span className="min-w-0 text-center">
        {lines.map((line, index) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: lines never reorder, and two can be alike
          <span key={index} className="block break-words">
            {line}
          </span>
        ))}
      </span>
      <Sign
        className={`shrink-0 ${size === "fill" ? "size-5.5" : "size-4.5"} ${copied ? "text-brand" : "text-muted-foreground"}`}
        strokeWidth={2}
        aria-hidden
      />
      <output className="sr-only">{copied ? "Copied" : ""}</output>
    </button>
  );
}
