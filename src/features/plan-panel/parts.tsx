"use client";

import { Check, ChevronRight, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

/**
 * Changes are kept as they are made, so this only goes back. It stays at the
 * top while the card is rolled, as it is once the keyboard takes half the
 * screen.
 */
export function DoneButton({ onDone }: { onDone: () => void }) {
  return (
    <div className="sticky top-3.5 z-10 -mt-0.5 -mr-1 flex h-0.5 justify-end">
      <button
        type="button"
        className="press relative flex h-[42px] shrink-0 cursor-pointer items-center gap-1.5 rounded-[14px] bg-[#111114] pr-4 pl-3 text-[15px] font-extrabold text-white before:absolute before:-inset-1"
        // The field being typed in keeps the cursor until the tap has landed.
        // Saving it on the way could grow the card and move Done from under it.
        onMouseDown={(event) => event.preventDefault()}
        onClick={onDone}
      >
        <Check className="size-[19px]" strokeWidth={2.8} aria-hidden /> Done
      </button>
    </div>
  );
}

/** What a row of the opened plan looks like, for one that isn't a button. */
export const ROW =
  "flex min-h-14 w-full min-w-0 flex-1 items-center gap-[13px] py-1.5 text-left";

/** A picture, what is known, and a word about it. */
export function RowFace({
  icon: Icon,
  picture,
  title,
  detail,
  isUrgent = false,
  opens,
}: {
  icon?: LucideIcon;
  /** A drawing in the place of the icon. */
  picture?: ReactNode;
  title: string;
  detail?: ReactNode;
  /** What stands under it still has to be done. */
  isUrgent?: boolean;
  /** An arrow says that a tap opens it. */
  opens: boolean;
}) {
  return (
    <>
      <span
        aria-hidden
        className="grid size-[25px] shrink-0 place-items-center text-[#302c7c]"
      >
        {Icon ? <Icon className="size-[23px]" strokeWidth={2} /> : picture}
      </span>
      <span className="min-w-0 flex-1">
        <span className="as-typed line-clamp-2 text-[16.5px] leading-[21px] font-bold break-words">
          {title}
        </span>
        {detail && (
          <span
            className={`as-typed line-clamp-2 text-[13.5px] leading-[18px] break-words ${
              isUrgent
                ? "font-bold text-[var(--to-pack-ink,#b3270f)]"
                : "font-semibold text-muted-foreground"
            }`}
          >
            {detail}
          </span>
        )}
      </span>
      {opens && <Opens />}
    </>
  );
}

/**
 * One thing known about a plan. A tap opens only that. A row with a second
 * button has no arrow: a small one right beside "Directions" is easy to miss,
 * and missing it leaves the app.
 */
export function EditRow({
  first = false,
  aside,
  label,
  onOpen,
  ...face
}: Omit<Parameters<typeof RowFace>[0], "opens"> & {
  first?: boolean;
  /** A second button on the row, such as one that calls. */
  aside?: ReactNode;
  /** What a tap does, where the words on the row don't say it. */
  label?: string;
  /** Left out for one that can't be changed. */
  onOpen?: () => void;
}) {
  return (
    <li className={`flex items-center ${first ? "" : LINE}`}>
      {onOpen ? (
        <button
          type="button"
          aria-description={label}
          className={`${ROW} cursor-pointer`}
          onClick={onOpen}
        >
          <RowFace {...face} opens={!aside} />
        </button>
      ) : (
        <div className={ROW}>
          <RowFace {...face} opens={false} />
        </div>
      )}
      {aside}
    </li>
  );
}

/** Between two rows. */
export const LINE = "border-t border-[#111114]/10";

/** At the end of a row: a tap opens it. */
export function Opens() {
  return (
    <ChevronRight
      className="size-5 shrink-0 text-[#8a8a96]"
      strokeWidth={2.2}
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
