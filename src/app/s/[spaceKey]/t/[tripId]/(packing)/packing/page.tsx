import type { Metadata } from "next";
import { Suspense } from "react";
import { ActionButton } from "@/components/action-button";
import { frost } from "@/components/kit/day";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { getOutfitLinks } from "@/features/outfits/queries";
import { addPackingItems } from "@/features/packing/actions";
import { bagOwner, sortBags } from "@/features/packing/bags";
import { forLeg, legOf, mayBeAtHome } from "@/features/packing/leg";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { AddItem } from "@/features/packing/room/add-item";
import { ColdWeather } from "@/features/packing/room/cold-weather";
import { PackingRoom } from "@/features/packing/room/room";
import {
  bagFor,
  type RoomQuery,
  readRoom,
  roomQuery,
  stopsOf,
} from "@/features/packing/room/state";
import { ViewMenu } from "@/features/packing/room/view-menu";
import { RoomView } from "@/features/packing/room/view-state";
import { PackingSelection } from "@/features/packing/selection";
import { PetsPackingLink } from "@/features/pets/pet-links";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { daysBetween } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Packing" };

const STARTER_LIST =
  "Underwear, Bras, Socks, Pajamas, T-shirts, Pants, Sweater, Jacket, Shoes, Toothbrush, Toothpaste, Deodorant, Hairbrush, Skincare, Makeup, Towel, Medications, Supplements, Phone charger, Wallet, ID";

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<RoomQuery>;
};

export default async function PackingPage({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const query = await searchParams;
  const [trip, listed, people, links, { saved, onTrip }] = await Promise.all([
    getTrip(spaceKey, tripId),
    listPackingItems(spaceKey, tripId),
    listPeople(spaceKey),
    getOutfitLinks(spaceKey, tripId),
    listBags(spaceKey, tripId),
  ]);
  const leg = legOf(trip);
  const bags = sortBags(onTrip, people);
  const here = forLeg(listed, leg);
  // Someone alone has no use for a bag picked by whose it is.
  const wanted =
    query.bag ??
    (query.for && people.length > 1
      ? bagFor(query.for, bags, here)
      : undefined);
  const state = readRoom({ ...query, bag: wanted }, bags);
  const bag = bags.find((one) => one.id === state.bag);
  const owner = bag && bagOwner(bag, people);

  const stops = stopsOf(bags, people);
  const at = stops.findIndex((stop) => stop.id === state.bag);
  const beside = (which: string, stop: (typeof stops)[number] | undefined) =>
    stop && {
      name: stop.name,
      label: `${which}, ${stop.name}`,
      href: `${routes.packing(spaceKey, tripId)}${roomQuery({ ...state, bag: stop.id })}`,
    };
  // On the everyone view the basics are personal: a wallet and an ID each.
  const starterFor =
    people.find((person) => person.id === state.who)?.id ??
    (state.who === "all" && people.length > 1 ? EACH_PERSON : null);

  return (
    <RoomView state={state}>
      <Keep
        tripId={tripId}
        bag={state.bag}
        who={
          bag?.person_id ?? people.find((person) => person.id === state.who)?.id
        }
      />
      <PackingSelection
        spaceKey={spaceKey}
        tripId={tripId}
        leg={leg}
        items={here}
        bags={bags}
        more={saved.filter((one) => !onTrip.includes(one))}
      >
        <TitleBar
          spaceKey={spaceKey}
          tripId={tripId}
          title="Packing"
          one={{
            name: stops[at].name,
            before: beside("The bag before", stops[at - 1]),
            after: beside("The next bag", stops[at + 1]),
          }}
          line={
            leg === "home"
              ? "To go home"
              : bag
                ? owner
                  ? `${owner}'s bag`
                  : "Shared bag"
                : "The whole trip"
          }
          tools={
            <ViewMenu people={people} links={links} starts={trip.start_date} />
          }
          add={
            <AddItem
              people={people}
              days={daysBetween(trip.start_date, trip.end_date) + 1}
              starts={trip.start_date}
              got={listed
                .filter((item) => item.home_only)
                .map((item) => item.name)}
            />
          }
        />
        <PackingRoom
          people={people}
          links={links}
          leftBehind={listed
            .filter((item) => mayBeAtHome(item, trip))
            .map((item) => item.id)}
          offer={
            leg === "out" && (
              <Suspense>
                <ColdWeather
                  spaceKey={spaceKey}
                  tripId={tripId}
                  people={people}
                />
              </Suspense>
            )
          }
          empty={
            <div
              className={`${frost("open")} mx-auto max-w-md space-y-3 rounded-[22px] p-5`}
            >
              <p>
                Nothing on the list yet. Add things one by one with the + at the
                top, or start from what most people bring.
              </p>
              <ActionButton
                action={addPackingItems.bind(
                  null,
                  spaceKey,
                  tripId,
                  starterFor,
                  STARTER_LIST,
                )}
              >
                {starterFor === EACH_PERSON
                  ? "Start each of you with the basics"
                  : "Start with the basics"}
              </ActionButton>
            </div>
          }
        >
          <PetsPackingLink spaceKey={spaceKey} tripId={tripId} />
        </PackingRoom>
      </PackingSelection>
    </RoomView>
  );
}
