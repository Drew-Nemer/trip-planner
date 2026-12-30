"use client";

import { Check, type LucideIcon, Pencil } from "lucide-react";
import type { ReactNode } from "react";

/** Changes are kept as they are made, so this only goes back. */
export function DoneButton({ onDone }: { onDone: () => void }) {
  return (
    <button
      type="button"
      className="press absolute top-3.5 right-3 z-10 flex h-[42px] cursor-pointer items-center gap-1.5 rounded-[14px] bg-[#111114] pr-4 pl-3 text-[15px] font-extrabold text-white before:absolute before:-inset-1"
      // The field being typed in keeps the cursor until the tap has landed.
      // Saving it on the way could grow the card and move Done from under it.
      onMouseDown={(event) => event.preventDefault()}
      onClick={onDone}
    >
      <Check className="size-[19px]" strokeWidth={2.8} aria-hidden /> Done
    </button>
  );
}

/** One thing known about a plan, with a pencil. A tap opens only that. */
export function EditRow({
  icon: Icon,
  title,
  detail,
  first = false,
  aside,
  onOpen,
}: {
  icon: LucideIcon;
  title: string;
  detail?: string | null;
  first?: boolean;
  /** A second button on the row, such as one that copies. */
  aside?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <li
      className={`flex items-center ${first ? "" : "border-t border-[#111114]/10"}`}
    >
      <button
        type="button"
        className="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-[13px] py-1.5 text-left"
        onClick={onOpen}
      >
        <Icon
          className="size-[23px] shrink-0 text-[#302c7c]"
          strokeWidth={2}
          aria-hidden
        />
        <span className="min-w-0 flex-1">
          <span className="as-typed line-clamp-2 text-[16.5px] leading-[21px] font-bold break-words">
            {title}
          </span>
          {detail && (
            <span className="as-typed line-clamp-2 text-[13.5px] leading-[18px] font-semibold break-words text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
        {!aside && <Pen />}
      </button>
      {aside}
      {aside && (
        <button
          type="button"
          tabIndex={-1}
          aria-hidden
          className="grid h-11 cursor-pointer place-items-center pl-2"
          onClick={onOpen}
        >
          <Pen />
        </button>
      )}
    </li>
  );
}

export function Pen() {
  return (
    <Pencil
      className="size-[18px] shrink-0 text-[#8a8a96]"
      strokeWidth={1.9}
      aria-hidden
    />
  );
}

/** For what goes to another page and looks like the buttons beside it. */
export const WIDE =
  "press flex h-[50px] min-w-0 flex-1 cursor-pointer items-center justify-center gap-2 rounded-[15px] bg-[#302c7c]/8 px-3 text-[15.5px] font-extrabold text-[#302c7c] hover:bg-[#302c7c]/14";

/** One of the pale buttons at the foot of the card. */
export function WideButton({
  icon: Icon,
  children,
  ...button
}: {
  icon: LucideIcon;
  children: ReactNode;
  onClick: () => void;
  "aria-expanded"?: boolean;
}) {
  return (
    <button type="button" className={WIDE} {...button}>
      <Icon className="size-[21px] shrink-0" strokeWidth={2.2} aria-hidden />
      {children}
    </button>
  );
}

/** A choice among a few, or something to add: pale, and ink blue when on. */
export function Pick({
  on,
  icon: Icon,
  children,
  onClick,
}: {
  /** Left out for a button that adds something. */
  on?: boolean;
  icon?: LucideIcon;
  children: ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      className={`press flex min-h-11 cursor-pointer items-center gap-2 rounded-[14px] px-3.5 text-[15px] font-bold ${
        on
          ? "bg-[#302c7c] text-white"
          : "bg-[#302c7c]/8 text-[#302c7c] hover:bg-[#302c7c]/14"
      }`}
      onClick={onClick}
    >
      {Icon && <Icon className="size-[19px]" strokeWidth={2.1} aria-hidden />}
      <span className="as-typed">{children}</span>
    </button>
  );
}

/** What a line is for when it isn't being changed: call it, go there. */
export function Go({
  href,
  label,
  children,
}: {
  href: string;
  label: string;
  children: ReactNode;
}) {
  const isWeb = /^https?:/i.test(href);
  return (
    <a
      href={href}
      aria-label={label}
      {...(isWeb && { target: "_blank", rel: "noreferrer" })}
      className="press ml-2 flex h-11 shrink-0 items-center rounded-[14px] bg-[#302c7c]/8 px-3.5 text-[15px] font-bold text-[#302c7c] hover:bg-[#302c7c]/14 max-[359px]:px-2 max-[359px]:text-sm"
    >
      {children}
    </a>
  );
}

/** "12 Elm Street" and "Springfield, MA 01103": what is looked for comes first. */
export function inTwoLines(address: string): [string, string] {
  const [first, ...rest] = address.split(/,\s*/);
  return [first, rest.join(", ")];
}
