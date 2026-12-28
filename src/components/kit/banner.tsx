import { CircleCheck, Info, type LucideIcon, WifiOff, X } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/**
 * What kind of news it is. `note` takes the color of the area it is in,
 * `todo` is the app's red for something that still needs doing, `done` is
 * its teal, and `offline` is ink because the whole screen is affected.
 */
export type BannerTone = "note" | "todo" | "done" | "offline";

const ICON: Record<BannerTone, LucideIcon> = {
  note: Info,
  todo: Info,
  done: CircleCheck,
  offline: WifiOff,
};

const TINT: Record<BannerTone, string> = {
  note: "[--tint:var(--area,var(--muted-foreground))]",
  todo: "[--tint:var(--hot)]",
  done: "[--tint:var(--brand)]",
  offline: "",
};

/**
 * One line of news about the whole screen that stays until it stops being
 * true or is closed: no signal, the trip starts tomorrow, three things are
 * in no bag. At most one per screen, straight under the title.
 *
 * Not for "it worked" (that is a toast, which leaves by itself), not for one
 * row's problem (say it on the row), and not for teaching (a coach mark).
 */
export function Banner({
  tone = "note",
  icon,
  title,
  children,
  action,
  onClose,
  className,
}: {
  tone?: BannerTone;
  /** Replaces the tone's usual icon. */
  icon?: LucideIcon;
  /** The news itself, in a few words. */
  title: string;
  /** One more line, only if the title cannot carry it. */
  children?: ReactNode;
  /** The one thing to do about it: a link or a button, in plain text. */
  action?: ReactNode;
  /** Shows a close button. Leave out when the news cannot be waved away. */
  onClose?: () => void;
  className?: string;
}) {
  const Icon = icon ?? ICON[tone];
  const ink = tone === "offline";
  return (
    <output
      className={cn(
        "flex items-start gap-3 rounded-2xl py-2.5 pr-2 pl-3.5",
        TINT[tone],
        ink
          ? "bg-primary text-primary-foreground"
          : "bg-[color-mix(in_oklab,var(--tint)_10%,var(--surface))] text-foreground",
        className,
      )}
    >
      <Icon
        aria-hidden
        className={cn(
          "mt-1 size-5 shrink-0",
          !ink &&
            "text-[color-mix(in_oklab,var(--tint)_80%,var(--foreground))]",
        )}
      />
      <span className="min-w-0 flex-1 py-0.5">
        <span className="block font-semibold">{title}</span>
        {children && (
          <span
            className={cn(
              "block text-sm",
              ink ? "text-primary-foreground/85" : "text-muted-foreground",
            )}
          >
            {children}
          </span>
        )}
        {action && (
          <span className="block text-sm font-semibold underline underline-offset-4 [&_a]:inline-flex [&_a]:min-h-11 sm:[&_a]:min-h-9 [&_a]:items-center [&_button]:inline-flex [&_button]:min-h-11 sm:[&_button]:min-h-9 [&_button]:cursor-pointer [&_button]:items-center [&_button]:underline [&_button]:underline-offset-4">
            {action}
          </span>
        )}
      </span>
      {onClose && (
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className={cn(
            "press grid size-11 shrink-0 cursor-pointer place-items-center rounded-full sm:size-9",
            ink ? "hover:bg-primary-foreground/15" : "hover:bg-secondary",
          )}
        >
          <X className="size-4" aria-hidden />
        </button>
      )}
    </output>
  );
}
