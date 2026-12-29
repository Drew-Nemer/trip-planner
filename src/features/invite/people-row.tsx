import { UserPlus } from "lucide-react";
import Link from "next/link";
import { Face } from "@/features/spaces/who-picker";
import type { Person } from "@/lib/database.types";

/** As many faces, or names, as fit on one line of a phone. */
const FEW = 3;

/** Who is coming, on the overview: their faces, and the way to add more. */
export function PeopleRow({
  href,
  people,
}: {
  href: string;
  people: Person[];
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex min-h-16 items-center gap-3.5 px-4 py-3 transition-colors hover:bg-accent active:bg-accent"
      >
        <span className="icon-tile tint-emerald-600 grid size-10 shrink-0 place-items-center rounded-full">
          <UserPlus className="size-5" aria-hidden />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold whitespace-nowrap">
            Who’s coming
          </span>
          <span className="as-typed mt-0.5 block truncate text-sm text-muted-foreground">
            {people.length > FEW
              ? `${people.length} people`
              : people.map(({ name }) => name).join(", ")}
          </span>
        </span>
        <span className="flex shrink-0 -space-x-2">
          {people.slice(0, FEW).map((person) => (
            <Face
              key={person.id}
              person={person}
              className="size-9 ring-2 ring-card"
            />
          ))}
        </span>
      </Link>
    </li>
  );
}
