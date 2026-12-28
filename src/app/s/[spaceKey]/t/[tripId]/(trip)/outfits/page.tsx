import type { Metadata } from "next";
import { Empty } from "@/components/empty";
import { AREA_ICONS } from "@/components/icons";
import { SlidingSegments } from "@/components/kit/motion";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { addOutfit } from "@/features/outfits/actions";
import { LookDetails } from "@/features/outfits/look-details";
import { EmptyLook, LookTile } from "@/features/outfits/look-tile";
import { inTripOrder, undressedPlans } from "@/features/outfits/looks";
import { NewOutfit } from "@/features/outfits/new-outfit";
import { buildOutfitViews, getOutfitLinks } from "@/features/outfits/queries";
import { listPackingItems } from "@/features/packing/queries";
import { OutfitPicker } from "@/features/schedule/outfit-picker";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import type { Person } from "@/lib/database.types";
import { eachDay } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Outfits" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{ who?: string }>;
};

export default async function OutfitsPage(props: Props) {
  const { spaceKey, tripId } = await props.params;
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Outfits"
        add={<AddOutfit {...props} />}
      />
      <Outfits {...props} />
    </>
  );
}

/** Opens on whoever the page is showing. */
async function AddOutfit({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { who } = await searchParams;
  const people = await listPeople(spaceKey);
  return (
    <NewOutfit
      people={people}
      defaultPersonId={people.find((person) => person.id === who)?.id ?? null}
      onAdd={addOutfit.bind(null, spaceKey, tripId, null)}
    />
  );
}

async function Outfits({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const { who } = await searchParams;
  const [trip, links, packingItems, activities, people] = await Promise.all([
    getTrip(spaceKey, tripId),
    getOutfitLinks(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listActivities(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const outfits = inTripOrder(
    buildOutfitViews(links, packingItems, activities),
  );
  const base = routes.outfits(spaceKey, tripId);
  const days = eachDay(trip.start_date, trip.end_date);
  const add = addOutfit.bind(null, spaceKey, tripId, null);

  const known = new Set(people.map((person) => person.id));
  const nobodys = outfits.filter(
    (outfit) => !outfit.person_id || !known.has(outfit.person_id),
  );
  // The same "whose" filter as the packing list, under the same name.
  const only = people.find((person) => person.id === who) ?? null;
  const onlyNobodys = who === "shared" && nobodys.length > 0;

  // One section per person, then what belongs to nobody in particular. Once
  // there are outfits, someone with none is left out while everyone is
  // showing: not every traveller plans what they wear.
  type Section = {
    key: string;
    label: string;
    person: Person | null;
    looks: typeof outfits;
    /** Whether plans with nothing to wear are shown here. */
    offers: boolean;
  };
  const everyone: Section[] = people.map((person) => ({
    key: person.id,
    label: person.name,
    person,
    looks: outfits.filter((outfit) => outfit.person_id === person.id),
    offers: true,
  }));
  const anyone: Section = {
    key: "shared",
    label: "Anyone",
    person: null,
    looks: nobodys,
    offers: people.length === 0,
  };
  const sections = only
    ? everyone.filter((section) => section.key === only.id)
    : onlyNobodys
      ? [anyone]
      : [...everyone, anyone].filter(
          (section) =>
            section.looks.length > 0 ||
            (outfits.length === 0 && section.offers),
        );

  return (
    <div data-wide className="space-y-5">
      {people.length > 1 && (
        <div className="min-w-0 overflow-x-auto [scrollbar-width:none]">
          <SlidingSegments
            label="Whose outfits"
            value={only ? only.id : onlyNobodys ? "shared" : "all"}
            options={[
              { value: "all", label: "Everyone", href: base },
              ...people.map((person) => ({
                value: person.id,
                label: person.name,
                href: `${base}?who=${person.id}`,
              })),
              ...(nobodys.length > 0
                ? [
                    {
                      value: "shared",
                      label: "Anyone",
                      href: `${base}?who=shared`,
                    },
                  ]
                : []),
            ]}
          />
        </div>
      )}

      {outfits.length === 0 && (
        <div className="max-w-2xl">
          <Empty icon={AREA_ICONS.outfits} title="No outfits yet">
            One for the drive, one for dinner, one for the slopes. Name one
            below, then tap its figure to dress it. New pieces go on the packing
            list for you.
          </Empty>
          <PersonQuickAdd
            key={who}
            people={people}
            defaultPersonId={only?.id ?? null}
            unowned="Anyone"
            onAdd={add}
            label="Name a new outfit"
            placeholder="Saturday dinner"
          />
        </div>
      )}

      {sections.map(({ key, label, person, looks, offers }) => {
        const undressed = offers
          ? undressedPlans(activities, outfits, person, people)
          : [];
        if (outfits.length === 0 && undressed.length === 0) return null;
        return (
          <section key={key} aria-label={label}>
            {sections.length > 1 && <h2 className="eyebrow mb-2">{label}</h2>}
            {looks.length === 0 && outfits.length > 0 && (
              <p className="text-muted-foreground">No outfits yet</p>
            )}
            {looks.length > 0 && (
              <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                {looks.map((outfit) => (
                  <LookTile
                    key={outfit.id}
                    outfit={outfit}
                    wearer={person}
                    spaceKey={spaceKey}
                    details={
                      <LookDetails
                        outfit={outfit}
                        people={people}
                        activities={activities}
                        packingItems={packingItems}
                        days={days}
                        spaceKey={spaceKey}
                      />
                    }
                  />
                ))}
              </div>
            )}
            {undressed.length > 0 && (
              <>
                <h3
                  className={`label-tiny mb-2 text-muted-foreground ${looks.length > 0 ? "mt-5" : ""}`}
                >
                  Nothing chosen yet
                </h3>
                <ul className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1 [scrollbar-width:none] lg:mx-0 lg:px-0">
                  {undressed.map((plan) => (
                    <EmptyLook
                      key={plan.id}
                      plan={plan}
                      who={person?.name ?? null}
                    >
                      <OutfitPicker
                        activity={plan}
                        outfits={outfits}
                        worn={new Set()}
                        people={people}
                        wearer={person}
                        spaceKey={spaceKey}
                      />
                    </EmptyLook>
                  ))}
                </ul>
              </>
            )}
          </section>
        );
      })}
    </div>
  );
}
