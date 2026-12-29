import Image, { type StaticImageData } from "next/image";
import Link from "next/link";
import bookings from "./looks/bookings.webp";
import calendar from "./looks/calendar.webp";
import path from "./looks/path.webp";
import { VIEWS, type View } from "./trip-views";

const PICTURES: Record<View, StaticImageData> = { path, calendar, bookings };

/** The ways to look at a trip, each as a small picture of itself. */
export function LookPictures({
  look,
  hrefOf,
  className,
}: {
  look: View;
  hrefOf: (view: View) => string;
  className?: string;
}) {
  return (
    <nav aria-label="Look at it as" className={className}>
      <ul className="grid grid-cols-3 gap-2">
        {(Object.keys(VIEWS) as View[]).map((view) => {
          const inside = (
            <>
              <Image
                src={PICTURES[view]}
                alt=""
                unoptimized
                draggable={false}
                className={`w-full rounded-[1.125rem] border ${view === look ? "border-foreground ring-1 ring-foreground" : "border-foreground/15"}`}
              />
              <span
                className={`mt-1 block ${view === look ? "font-bold" : "font-medium"}`}
              >
                {VIEWS[view].label}
              </span>
            </>
          );
          const shared = "press block w-full cursor-pointer text-center";
          return (
            <li key={view}>
              {view === look ? (
                <button
                  type="button"
                  aria-current="page"
                  onClick={(event) =>
                    event.currentTarget.closest("dialog")?.close()
                  }
                  className={shared}
                >
                  {inside}
                </button>
              ) : (
                <Link href={hrefOf(view)} className={shared}>
                  {inside}
                </Link>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
