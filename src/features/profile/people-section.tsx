import { Check, Pencil, Plus, Users } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { ActionButton } from "@/components/action-button";
import { ActionForm } from "@/components/action-form";
import { ConfirmButton } from "@/components/confirm-button";
import { Empty } from "@/components/empty";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { setMe } from "@/features/accounts/actions";
import { lookFor } from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { addPerson, removePerson, setAvatar } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { FigurePicker } from "@/features/spaces/figure-picker";
import type { Person } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { cn } from "@/lib/utils";
import { updatePerson } from "./actions";
import { detailFacts } from "./details";
import { PersonForm } from "./person-form";

/** Plain clothes, so the figure's shape and hair are what you look at. */
const BASICS = [
  lookFor("white tee", "top"),
  lookFor("blue jeans", "bottom"),
].filter((look) => look !== null);

function AddPerson({
  spaceKey,
  triggerClassName,
  children,
}: {
  spaceKey: string;
  triggerClassName: string;
  children: ReactNode;
}) {
  return (
    <Sheet
      title="Add a person"
      triggerClassName={triggerClassName}
      trigger={children}
    >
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
    </Sheet>
  );
}

/**
 * Everyone in the household, as a row of faces, and the one who is picked:
 * their figure, their name and whatever optional details they have given.
 * It opens on whoever this device was said to belong to, and everyone else is
 * one tap away, because the link opens the whole household.
 */
export function PeopleSection({
  spaceKey,
  people,
  me,
  who,
  tripId,
}: {
  spaceKey: string;
  people: Person[];
  /** Who uses this device, when somebody has said. */
  me: Person | null;
  /** The person picked in the address, if any. */
  who?: string;
  /** The trip this page was opened from, kept while switching people. */
  tripId?: string;
}) {
  const person = people.find((p) => p.id === who) ?? me ?? people[0];

  return (
    <section id="people" className="mt-8 scroll-mt-6">
      <h2 className="font-display text-2xl">People</h2>
      {!person ? (
        <Empty
          icon={Users}
          title="No people yet"
          action={
            <AddPerson spaceKey={spaceKey} triggerClassName="btn btn-primary">
              <Plus className="size-4" aria-hidden /> Add a person
            </AddPerson>
          }
        >
          Whoever is coming along. Their things, outfits and to-dos carry their
          name.
        </Empty>
      ) : (
        <>
          <ul className="-mx-5 mt-3 flex snap-x gap-1 overflow-x-auto px-5 pb-1">
            {people.map((each) => {
              const current = each.id === person.id;
              return (
                <li key={each.id} className="shrink-0 snap-start">
                  <Link
                    href={routes.profile(spaceKey, { who: each.id, tripId })}
                    replace
                    scroll={false}
                    aria-current={current ? "true" : undefined}
                    className="press flex w-[4.5rem] flex-col items-center gap-1.5 rounded-2xl py-1.5 text-center"
                  >
                    <CroquisFigure
                      looks={[]}
                      label=""
                      crop="face"
                      className={cn(
                        "stage size-14 rounded-full",
                        current
                          ? "ring-2 ring-foreground ring-offset-2 ring-offset-background"
                          : "opacity-80",
                      )}
                      {...figureOf(each.avatar)}
                    />
                    <span
                      className={cn(
                        "as-typed w-full truncate text-[13px]",
                        current
                          ? "font-semibold text-foreground"
                          : "text-muted-foreground",
                      )}
                    >
                      {each.name}
                    </span>
                  </Link>
                </li>
              );
            })}
            <li className="shrink-0 snap-start">
              <AddPerson
                spaceKey={spaceKey}
                triggerClassName="press flex w-[4.5rem] cursor-pointer flex-col items-center gap-1.5 rounded-2xl py-1.5 text-[13px] text-muted-foreground"
              >
                <span className="grid size-14 place-items-center rounded-full border border-dashed border-input">
                  <Plus className="size-5" aria-hidden />
                </span>
                Add
              </AddPerson>
            </li>
          </ul>

          <PersonBlock key={person.id} spaceKey={spaceKey} person={person}>
            {/* With one person there is nobody to tell apart. */}
            {people.length > 1 && (
              <WhoseDevice
                spaceKey={spaceKey}
                person={person}
                isMe={person.id === me?.id}
              />
            )}
          </PersonBlock>
        </>
      )}
    </section>
  );
}

/**
 * Whether this is the person who uses this device. Saying so on someone else
 * is how it is changed, so there is nothing to switch off.
 */
function WhoseDevice({
  spaceKey,
  person,
  isMe,
}: {
  spaceKey: string;
  person: Person;
  isMe: boolean;
}) {
  return (
    <div className="mt-3" aria-live="polite">
      {isMe ? (
        <p className="flex items-center gap-1.5 text-[15px] font-semibold">
          <Check className="size-4 shrink-0" aria-hidden />
          This is you on this device
        </p>
      ) : (
        <>
          <ActionButton
            action={setMe.bind(null, spaceKey, person.id)}
            className="chip min-h-11 cursor-pointer"
          >
            This is me
          </ActionButton>
          <p className="mt-1.5 text-[13px] text-muted-foreground">
            Opens the profile here first on this device. It isn’t a sign-in.
          </p>
        </>
      )}
    </div>
  );
}

/** One person: the figure opens its picker, Edit opens name and details. */
function PersonBlock({
  spaceKey,
  person,
  children,
}: {
  spaceKey: string;
  person: Person;
  children: ReactNode;
}) {
  const facts = detailFacts(person);
  return (
    <div className="mt-3 flex gap-4 border-t border-border pt-5">
      <Sheet
        title={`${person.name}’s figure`}
        triggerLabel={`Change ${person.name}’s figure`}
        triggerClassName="press shrink-0 cursor-pointer self-start rounded-2xl"
        trigger={
          <CroquisFigure
            looks={BASICS}
            label=""
            className="stage h-52 w-auto rounded-2xl sm:h-64"
            {...figureOf(person.avatar)}
          />
        }
      >
        <FigurePicker
          name={person.name}
          avatar={person.avatar}
          onChange={setAvatar.bind(null, spaceKey, person.id)}
        />
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <h3 className="as-typed font-display text-2xl leading-tight break-words">
          {person.name}
        </h3>
        <p className="mt-1 text-[15px] text-muted-foreground">
          {facts.length > 0 ? facts.join(" · ") : "No details yet"}
        </p>
        {children}
        <p className="mt-3 text-[13px] text-muted-foreground">
          Tap the figure to change skin, build and hair.
        </p>
        <div className="mt-4">
          <Sheet
            title={person.name}
            triggerClassName="tool -ml-2.5"
            trigger={
              <>
                <Pencil className="size-4" aria-hidden /> Name and details
              </>
            }
          >
            <PersonForm
              action={updatePerson.bind(null, spaceKey, person.id)}
              person={person}
              footer={
                <ConfirmButton
                  action={removePerson.bind(null, spaceKey, person.id)}
                  confirmLabel="Remove, and keep their things"
                  pendingLabel="Removing…"
                >
                  Remove
                </ConfirmButton>
              }
            />
          </Sheet>
        </div>
      </div>
    </div>
  );
}
