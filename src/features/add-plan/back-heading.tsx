"use client";

import { ChevronLeft } from "lucide-react";
import { type ReactNode, useEffect, useRef } from "react";

/** What a step inside the add panel is about, with the way back before it. */
export function BackHeading({
  picture,
  takesFocus = false,
  onBack,
  children,
}: {
  /** Before the words: the plan it is about. */
  picture?: ReactNode;
  /** Where nothing is typed, so that what is new is read out. */
  takesFocus?: boolean;
  onBack: () => void;
  children: ReactNode;
}) {
  const heading = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (takesFocus) heading.current?.focus();
  }, [takesFocus]);
  return (
    <div className="flex shrink-0 items-center">
      <button
        type="button"
        aria-label="Back"
        onClick={onBack}
        className="press -my-1 -ml-1.5 grid h-11 w-10 shrink-0 cursor-pointer place-items-center rounded-xl"
      >
        <ChevronLeft className="size-5.5" strokeWidth={2.4} aria-hidden />
      </button>
      {picture}
      <h2
        ref={heading}
        tabIndex={-1}
        className="as-typed line-clamp-2 min-w-0 flex-1 text-xl/6 font-extrabold outline-none"
      >
        {children}
      </h2>
    </div>
  );
}
