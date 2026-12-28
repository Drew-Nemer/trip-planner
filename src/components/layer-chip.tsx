import Link from "next/link";
import type { ReactNode } from "react";

/**
 * A chip that switches one layer of an area on or off, such as the outfits
 * on the plan. Like the view switch it is a link, so the choice lives in the
 * address and survives a reload or a shared link.
 */
export function LayerChip({
  on,
  href,
  title,
  children,
}: {
  on: boolean;
  /** Where the other state lives. */
  href: string;
  /** Shown on hover, for a chip that is only an icon on a small screen. */
  title?: string;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      replace
      scroll={false}
      title={title}
      aria-current={on ? "true" : undefined}
      className={`chip min-h-11 min-w-11 justify-center ${on ? "chip-on" : ""}`}
    >
      {children}
    </Link>
  );
}
