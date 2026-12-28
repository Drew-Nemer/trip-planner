import type { LucideIcon } from "lucide-react";
import Link from "next/link";

export type SegmentOption = {
  value: string;
  label: string;
  href: string;
  icon?: LucideIcon;
};

/**
 * The switch between ways of looking at one area: list, bags, people; later
 * list, calendar, map. Each choice is a link, so the view is part of the
 * address: it survives a refresh, the back button, and being sent to someone.
 */
export function SegmentedLinks({
  label,
  options,
  current,
}: {
  /** What is being switched, for screen readers: "Packing view". */
  label: string;
  options: SegmentOption[];
  current: string;
}) {
  return (
    <nav
      aria-label={label}
      className="inline-flex rounded-full border border-glass-border bg-glass-strong p-1"
    >
      {options.map(({ value, label: name, href, icon: Icon }) => (
        <Link
          key={value}
          href={href}
          replace
          scroll={false}
          aria-current={value === current ? "true" : undefined}
          className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-sm font-medium transition-colors sm:px-3.5 ${
            value === current
              ? "bg-primary text-primary-foreground"
              : "text-muted-foreground hover:text-foreground"
          }`}
        >
          {Icon && <Icon className="size-4" aria-hidden />}
          {name}
        </Link>
      ))}
    </nav>
  );
}
