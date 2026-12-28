import type { Person } from "@/lib/database.types";

const TINTS = [
  "bg-mist text-pine-deep",
  "bg-sand text-ink",
  "bg-line text-ink",
];

/**
 * Whose something is, as a small name tag. Each person keeps one colour, so
 * a mixed list can be read at a glance.
 */
export function PersonTag({
  people,
  personId,
  unowned,
}: {
  people: Person[];
  personId: string | null;
  /** Shown when it belongs to nobody in particular. Nothing is shown if left out. */
  unowned?: string;
}) {
  const index = people.findIndex((person) => person.id === personId);
  if (index === -1 && !unowned) return null;
  return (
    <span
      className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
        index === -1
          ? "border border-line text-muted-foreground"
          : TINTS[index % TINTS.length]
      }`}
    >
      {index === -1 ? unowned : people[index].name}
    </span>
  );
}
