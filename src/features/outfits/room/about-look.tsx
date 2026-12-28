import { ExternalLink } from "lucide-react";
import type { ReactNode } from "react";
import { ConfirmButton } from "@/components/confirm-button";
import type { Activity, Person } from "@/lib/database.types";
import { deleteOpenOutfit, updateOutfit } from "../actions";
import { parseInspo } from "../inspo";
import { OutfitForm } from "../outfit-form";
import type { OutfitView } from "../queries";

/**
 * What can't be seen on her: the look's name, whose it is, what it is worn
 * for, notes and links. Its clothes are changed in the room, not here.
 */
export function AboutLook({
  spaceKey,
  outfit,
  people,
  activities,
  days,
  place,
}: {
  spaceKey: string;
  outfit: OutfitView;
  people: Person[];
  activities: Activity[];
  days: string[];
  /** Moves it earlier or later in its day. */
  place?: ReactNode;
}) {
  const inspo = parseInspo(outfit.inspo);
  return (
    <>
      {inspo.length > 0 && (
        <ul aria-label="Inspiration" className="mb-5 flex flex-wrap gap-2">
          {inspo.map((link) => (
            <li key={link.href}>
              <a
                href={link.href}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-muted px-4 text-sm hover:bg-accent"
              >
                <ExternalLink className="size-4" aria-hidden /> {link.label}
              </a>
            </li>
          ))}
        </ul>
      )}
      {place && <div className="mb-5">{place}</div>}
      <OutfitForm
        action={updateOutfit.bind(null, spaceKey, outfit.id)}
        outfit={outfit}
        people={people}
        activities={activities}
        days={days}
        footer={
          <ConfirmButton
            action={deleteOpenOutfit.bind(
              null,
              spaceKey,
              outfit.trip_id,
              outfit.id,
            )}
            confirmLabel="Tap again to delete"
          >
            Delete
          </ConfirmButton>
        }
      />
    </>
  );
}
