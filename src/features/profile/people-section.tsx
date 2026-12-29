import Image from "next/image";
import Link from "next/link";
import { ActionForm } from "@/components/action-form";
import { AnchorSheet } from "@/components/anchor-sheet";
import { Field } from "@/components/field";
import { NamePlate } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { SHADOW, STANDS } from "@/features/pictures/scene-and-panel";
import house from "@/features/pictures/standing/house.webp";
import { addPerson } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { homeNotFound } from "@/features/spaces/home";
import { HomeForm } from "@/features/spaces/home-form";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import type { Person, Space } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";

const FIGURE =
  "relative h-[clamp(11rem,36dvh,20rem)] w-auto sm:h-[clamp(11rem,46dvh,38rem)] lg:h-[clamp(16rem,56dvh,34rem)]";
const PLATE = "mt-1.5";

/** A new person needs a name and nothing else. */
export function NewPersonForm({ spaceKey }: { spaceKey: string }) {
  return (
    <ActionForm
      action={addPerson.bind(null, spaceKey)}
      submitLabel="Add"
      className="space-y-4"
    >
      <Field label="First name">
        <input
          name="name"
          className="input"
          required
          maxLength={40}
          autoComplete="off"
        />
      </Field>
    </ActionForm>
  );
}

/**
 * Everyone in the household, standing in front of their house, whoever uses
 * this device first. A tap on a person opens a screen of their own, and a
 * tap on the house says where trips start from. More people than fit slide
 * sideways.
 */
export function PeopleSection({
  spaceKey,
  space,
  people,
  me,
  tripId,
}: {
  spaceKey: string;
  space: Space;
  people: Person[];
  /** Who uses this device, when somebody has said. */
  me: Person | null;
  /** The trip the profile was opened from, for the way back. */
  tripId?: string;
}) {
  const meFirst = me
    ? [me, ...people.filter((person) => person.id !== me.id)]
    : people;

  return (
    <section
      id="people"
      aria-label="People and home"
      className="min-w-full shrink-0"
    >
      <ul className="flex items-end gap-1 sm:gap-4">
        <li className="mb-5 ml-auto w-26 shrink-0 lg:w-40">
          <AnchorSheet
            id="home"
            title="Where you leave from"
            triggerLabel={
              space.home ? `Home: ${space.home}` : "Add where you leave from"
            }
            triggerClassName={cn(STANDS, "w-full")}
            trigger={
              <>
                <span className={cn(SHADOW, "before:-bottom-1")}>
                  <Image src={house} alt="" unoptimized className="relative" />
                </span>
                <NamePlate
                  empty={!space.home}
                  className={cn(
                    PLATE,
                    !space.home && "text-muted-foreground",
                    homeNotFound(space) && "text-clay",
                  )}
                >
                  {space.home ?? "Add home"}
                </NamePlate>
              </>
            }
          >
            <HomeForm spaceKey={spaceKey} space={space} />
          </AnchorSheet>
        </li>
        {people.length === 0 && (
          <li className="mr-auto shrink-0">
            <Sheet
              title="Add a person"
              triggerClassName={STANDS}
              trigger={
                <>
                  <span className={cn(SHADOW, "before:bottom-[3.2%]")}>
                    <CroquisFigure
                      looks={PLAIN_CLOTHES}
                      label=""
                      className={cn(FIGURE, "opacity-45 grayscale")}
                      {...figureOf(null)}
                    />
                  </span>
                  <NamePlate empty className={PLATE}>
                    Add a person
                  </NamePlate>
                </>
              }
            >
              <NewPersonForm spaceKey={spaceKey} />
            </Sheet>
          </li>
        )}
        {meFirst.map((person) => (
          <li key={person.id} className="shrink-0 last:mr-auto">
            <Link
              href={routes.person(spaceKey, person.id, { tripId })}
              aria-label={
                person.id === me?.id ? `${person.name}, you` : person.name
              }
              className={STANDS}
            >
              <span className={cn(SHADOW, "before:bottom-[3.2%]")}>
                <CroquisFigure
                  looks={PLAIN_CLOTHES}
                  label=""
                  className={FIGURE}
                  {...figureOf(person.avatar)}
                />
              </span>
              <NamePlate className={cn(PLATE, "max-w-32!")}>
                <span className="as-typed">{person.name}</span>
                {people.length > 1 && person.id === me?.id && (
                  <span className="font-semibold text-muted-foreground">
                    {" "}
                    · you
                  </span>
                )}
              </NamePlate>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
