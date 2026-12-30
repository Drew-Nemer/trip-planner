import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { figureOf } from "@/features/spaces/avatar";
import type { Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";

/** As many faces as fit beside a title on a phone. */
const FACES = 3;

/**
 * The way into the profile from the trips page: the household's faces,
 * overlapping. A face needs no caption, so the words are for screen readers.
 */
export function ProfileLink({
  spaceKey,
  people,
}: {
  spaceKey: string;
  people: Person[];
}) {
  const more = people.length - FACES;
  return (
    <Link
      href={routes.profile(spaceKey)}
      aria-label="Profile: people, bags, pets and settings"
      className="press flex min-h-11 shrink-0 items-center rounded-full px-1 hover:bg-secondary"
    >
      <span className="flex -space-x-2.5">
        {people.slice(0, FACES).map((person) => (
          <CroquisFigure
            key={person.id}
            looks={[]}
            label=""
            crop="face"
            className="stage size-9 rounded-full ring-2 ring-background"
            {...figureOf(person.avatar)}
          />
        ))}
      </span>
      {more > 0 && (
        <span className="pl-1.5 text-[13px] font-semibold text-muted-foreground">
          +{more}
        </span>
      )}
      <span className="pl-2 text-sm font-semibold max-sm:hidden">Profile</span>
      <ChevronRight
        className="size-4 text-muted-foreground max-sm:hidden"
        aria-hidden
      />
    </Link>
  );
}
