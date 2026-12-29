import { ArrowLeft, ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { frost } from "@/components/kit/day";
import { deletedTrips, keptUntil } from "@/features/copies/copy";
import {
  BringBackButton,
  DownloadCopy,
  OpenCopyButton,
  OpenCopyFile,
  Until,
  When,
} from "@/features/copies/copy-buttons";
import { listCopies } from "@/features/copies/queries";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { getSpace } from "@/features/spaces/queries";
import { listTrips } from "@/features/trips/queries";
import { formatDateRange } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Deleted trips and copies" };

const PANEL = `${frost("open")} rounded-3xl`;

/**
 * Where a deleted trip waits to be brought back, and where the household's
 * own copies are. Nothing here replaces or deletes anything: a trip is added
 * again, and a whole copy opens as a household beside this one.
 */
export default async function CopiesPage({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  await getSpace(spaceKey);
  const [copies, trips] = await Promise.all([
    listCopies(spaceKey),
    listTrips(spaceKey),
  ]);
  const deleted = deletedTrips(copies, trips);

  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-[calc(0.75rem+var(--safe-top))] pb-16">
      <SceneryPicture
        scene="mountains"
        className="fixed inset-0 -z-1 h-lvh w-full"
      />
      <Link
        href={`${routes.profile(spaceKey)}#settings`}
        className="inline-flex min-h-11 items-center gap-1.5 font-semibold"
      >
        <ArrowLeft className="size-4" aria-hidden /> Profile
      </Link>
      <h1 className="title-page mt-2 text-[2.125rem]/[2.375rem]">
        Deleted trips
      </h1>
      <p className="mt-1 font-semibold">They wait here for 30 days.</p>

      <section className={`${PANEL} mt-5 px-1 py-1`}>
        {deleted.length === 0 ? (
          <p className="px-3 py-4">Nothing was deleted.</p>
        ) : (
          <ul className="[&>li+li]:border-t [&>li+li]:border-border">
            {deleted.map((trip) => (
              <li key={trip.id} className="flex items-center gap-3 px-3 py-3">
                <div className="min-w-0 flex-1">
                  <h2 className="as-typed font-semibold">{trip.name}</h2>
                  <p className="text-sm text-muted-foreground">
                    {formatDateRange(trip.start_date, trip.end_date)}
                    <br />
                    Kept until{" "}
                    <Until at={keptUntil(trip.copy.taken_at).toISOString()} />
                  </p>
                </div>
                <BringBackButton spaceKey={spaceKey} trip={trip} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={`${PANEL} mt-4 px-1 pb-1`}>
        <div className="px-3 pt-4 pb-3">
          <h2 className="title-page text-2xl">Copies of everything</h2>
          <p className="mt-1 text-sm text-pretty text-muted-foreground">
            One is kept every day you open the app, without pictures. A copy
            opens beside your trips, with a link of its own, and never replaces
            anything. Whoever has your private link can get these copies too.
          </p>
        </div>
        <div className="border-t border-border">
          <DownloadCopy spaceKey={spaceKey} />
        </div>
        <div className="border-t border-border">
          <OpenCopyFile />
        </div>
        {copies.length > 0 && (
          <details className="group/kept border-t border-border">
            <summary className="flex min-h-13 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-semibold [&::-webkit-details-marker]:hidden">
              <span className="flex-1">
                {copies.length} kept {copies.length === 1 ? "copy" : "copies"}
              </span>
              <ChevronDown
                className="size-4 transition-transform group-open/kept:rotate-180"
                aria-hidden
              />
            </summary>
            <ul className="border-t border-border [&>li+li]:border-t [&>li+li]:border-border">
              {copies.map((copy) => (
                <li
                  key={copy.id}
                  className="flex items-center gap-3 px-3 py-2.5"
                >
                  <div className="min-w-0 flex-1">
                    <p className="font-semibold">
                      <When at={copy.taken_at} />
                    </p>
                    <p className="as-typed truncate text-sm text-muted-foreground">
                      {copy.trips.map((trip) => trip.name).join(", ") ||
                        "No trips"}
                    </p>
                  </div>
                  <OpenCopyButton spaceKey={spaceKey} copy={copy} />
                </li>
              ))}
            </ul>
          </details>
        )}
      </section>
    </main>
  );
}
