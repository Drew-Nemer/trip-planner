import { ChevronRight, type LucideIcon } from "lucide-react";
import Link from "next/link";

/**
 * One level of the trip on the overview: where it stands in a few words,
 * and the way into it.
 */
export function AreaRow({
  href,
  icon: Icon,
  tint,
  title,
  figure,
  detail,
  progress,
}: {
  href: string;
  icon: LucideIcon;
  /** The area's colour, such as `AREA_TINTS.packing`. */
  tint?: string;
  title: string;
  /** The headline number or state: "12 of 30 packed", "4 plans". */
  figure: string;
  detail?: string;
  /** From 0 to 1, drawn as a bar when given. */
  progress?: number;
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-accent active:bg-accent"
      >
        <span
          className={`icon-tile grid size-10 shrink-0 place-items-center rounded-full ${tint ?? ""}`}
        >
          <Icon className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline justify-between gap-3">
            <span className="shrink-0 font-semibold">{title}</span>
            <span className="min-w-0 truncate text-sm font-medium">
              {figure}
            </span>
          </span>
          {progress !== undefined && (
            <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-secondary">
              <span
                className="block h-full rounded-full bg-brand transition-[width]"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </span>
          )}
          {detail && (
            <span className="mt-0.5 block truncate text-sm text-muted-foreground">
              {detail}
            </span>
          )}
        </span>
        <ChevronRight
          className="size-4 shrink-0 text-muted-foreground"
          aria-hidden
        />
      </Link>
    </li>
  );
}
