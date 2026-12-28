import { ChevronRight, PawPrint } from "lucide-react";
import Link from "next/link";
import { AreaRow } from "@/features/overview/area-row";
import { routes } from "@/lib/routes";
import { petProgress, whoIsWhere } from "./care";
import { getShownPetCare } from "./queries";

type Props = { spaceKey: string; tripId: string };

/**
 * The pets' row in the overview's list of areas. Nothing without pets, or
 * while they are switched off.
 */
export async function PetsAreaRow({ spaceKey, tripId }: Props) {
  const pets = await getShownPetCare(spaceKey, tripId);
  if (pets.length === 0) return null;
  const { ready, total, done } = petProgress(pets);
  return (
    <AreaRow
      href={routes.pets(spaceKey, tripId)}
      icon={PawPrint}
      title="Pets"
      figure={
        total === 0
          ? "No list yet"
          : done
            ? "All ready"
            : `${ready} of ${total} ready`
      }
      detail={whoIsWhere(pets)}
      progress={total > 0 ? ready / total : undefined}
    />
  );
}

/**
 * The way from the packing page to the pets' things. They are a list of
 * their own: never in a bag, an outfit or the packing count.
 */
export async function PetsPackingLink({ spaceKey, tripId }: Props) {
  const pets = (await getShownPetCare(spaceKey, tripId)).filter(
    (pet) => pet.list,
  );
  if (pets.length === 0) return null;
  const { total, ready } = petProgress(pets);
  return (
    <Link
      href={routes.pets(spaceKey, tripId)}
      className="flex min-h-11 items-center gap-2.5 border-t border-border pt-3 text-sm text-muted-foreground hover:text-foreground"
    >
      <PawPrint className="size-4 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 truncate">
        {whoIsWhere(pets)}
        {total > ready && ` · ${total - ready} to go`}
      </span>
      <ChevronRight className="size-4 shrink-0" aria-hidden />
    </Link>
  );
}
