import { ChevronRight, PawPrint } from "lucide-react";
import Link from "next/link";
import { routes } from "@/lib/routes";
import { petProgress, whoIsWhere } from "./care";
import { getShownPetCare } from "./queries";

type Props = { spaceKey: string; tripId: string };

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
