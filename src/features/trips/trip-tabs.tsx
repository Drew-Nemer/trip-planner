"use client";

import {
  CalendarDays,
  ListChecks,
  type LucideIcon,
  Luggage,
  Shirt,
} from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { routes } from "@/lib/routes";

/**
 * The trip's sections. A bar along the bottom of a phone, within thumb reach,
 * and a row under the header on wider screens.
 */
export function TripTabs({
  spaceKey,
  tripId,
}: {
  spaceKey: string;
  tripId: string;
}) {
  const pathname = usePathname();
  const tabs: { href: string; label: string; icon: LucideIcon }[] = [
    { href: routes.trip(spaceKey, tripId), label: "Plan", icon: CalendarDays },
    { href: routes.packing(spaceKey, tripId), label: "Packing", icon: Luggage },
    { href: routes.outfits(spaceKey, tripId), label: "Outfits", icon: Shirt },
    { href: routes.todos(spaceKey, tripId), label: "To-dos", icon: ListChecks },
  ];

  return (
    <nav
      aria-label="Trip sections"
      className="fixed inset-x-0 bottom-0 z-10 border-t border-line bg-card/95 pb-[env(safe-area-inset-bottom)] backdrop-blur sm:static sm:mt-5 sm:border-t-0 sm:bg-transparent sm:pb-0 sm:backdrop-blur-none"
    >
      <ul className="mx-auto flex max-w-2xl sm:gap-2 sm:px-5">
        {tabs.map(({ href, label, icon: Icon }) => {
          const current = pathname === href;
          return (
            <li key={href} className="flex-1 sm:flex-none">
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-xs font-medium sm:min-h-10 sm:flex-row sm:gap-2 sm:rounded-full sm:px-4 sm:text-sm ${
                  current
                    ? "text-pine sm:bg-pine sm:text-white"
                    : "text-muted-foreground hover:text-ink sm:border sm:border-line sm:bg-card"
                }`}
              >
                <Icon className="size-5 sm:size-4" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
