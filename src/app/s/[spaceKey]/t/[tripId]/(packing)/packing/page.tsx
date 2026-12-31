import type { Metadata } from "next";
import { io } from "next/cache";
import { headers } from "next/headers";
import { listActivities } from "@/features/itinerary/queries";
import { TitleBar } from "@/features/navigation/title-bar";
import { Keep } from "@/features/navigation/trip-place";
import { getOutfitLinks } from "@/features/outfits/queries";
import { bagOwner, sortBags } from "@/features/packing/bags";
import { progress } from "@/features/packing/group";
import { forLeg, legOf, mayBeAtHome, notComing } from "@/features/packing/leg";
import { inTripOrder } from "@/features/packing/looks";
import { listBags, listPackingItems } from "@/features/packing/queries";
import { AddItem } from "@/features/packing/room/add-item";
import { Adding, AddMore } from "@/features/packing/room/adding";
import { BagName } from "@/features/packing/room/bag-name";
import { NotComing } from "@/features/packing/room/not-coming";
import { NothingYet } from "@/features/packing/room/nothing-yet";
import { pileLabel, pileOf } from "@/features/packing/room/piles";
import { PackingRoom } from "@/features/packing/room/room";
import {
  ALL_BAGS,
  bagFor,
  type RoomQuery,
  readRoom,
  roomQuery,
  stopsOf,
} from "@/features/packing/room/state";
import { ViewMenu } from "@/features/packing/room/view-menu";
import { RoomView } from "@/features/packing/room/view-state";
import { PackingSelection } from "@/features/packing/selection";
import { readTripFacts } from "@/features/packing/suggest/read";
import { isWearing, wornThere } from "@/features/packing/wearing";
import { WhichBag } from "@/features/packing/which-bag";
import { PetsPackingLink } from "@/features/pets/pet-links";
import { sceneOfTrip } from "@/features/pictures/trip-scenery";
import { EACH_PERSON } from "@/features/spaces/by-person";
import { getMe } from "@/features/spaces/me";
import { listPeople } from "@/features/spaces/queries";
import { getTrip } from "@/features/trips/queries";
import { daysBetween } from "@/lib/dates";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Packing" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<RoomQuery>;
};

export default async function PackingPage({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const query = await searchParams;
  // Taken before anything is read, so what is saved meanwhile counts as newer.
  await io();
  // For one try only: too slow for the app to wait, so that it takes the
  // phone's copy. Only when the app reads it, not when the page is opened.
  if (!(await headers()).get("accept")?.includes("text/html")) {
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  const readAt = new Date().toISOString();
  const [trip, listed, people, linked, { saved, onTrip }, plans, scene, me] =
    await Promise.all([
      getTrip(spaceKey, tripId),
      listPackingItems(spaceKey, tripId),
      listPeople(spaceKey),
      getOutfitLinks(spaceKey, tripId),
      listBags(spaceKey, tripId),
      listActivities(spaceKey, tripId),
      sceneOfTrip(spaceKey, tripId),
      getMe(spaceKey),
    ]);
  const length = daysBetween(trip.start_date, trip.end_date) + 1;
  const { outfits, days } = inTripOrder(
    linked.outfits,
    linked.activities,
    plans,
    length,
  );
  const links = { ...linked, outfits };
  const leg = legOf(trip);
  const bags = sortBags(onTrip, people);
  const items = forLeg(listed, leg);
  const worn = wornThere(trip, plans, linked);
  const onThem = new Set(worn);
  // Someone alone has no use for a bag picked by whose it is.
  const wanted =
    query.bag ??
    (query.for && people.length > 1
      ? bagFor(query.for, bags, items)
      : undefined);
  const state = readRoom({ ...query, bag: wanted }, bags);
  const bag = bags.find((one) => one.id === state.bag);
  const owner = bag && bagOwner(bag, people);
  // A small bag that is open lies over the one it goes in.
  const around = bags.find((one) => one.id === bag?.inside);

  // A pile that is spread out has the strip to itself, with the way back.
  const inBag = items.filter((item) => item.bag_id === bag?.id);
  const pile =
    bag && state.view === "open" ? pileLabel(state.pile, inBag) : null;
  const inSmall = progress(inBag);
  const onPile = progress(inBag.filter((item) => pileOf(item) === state.pile));

  const stops = stopsOf(bags, people);
  const at = Math.max(
    0,
    stops.findIndex((stop) => stop.id === (around ?? bag)?.id),
  );
  // Without a short name the strip shows an arrow, as it does for the days.
  const beside = (which: string, stop: (typeof stops)[number] | undefined) =>
    stop && {
      label: `${which}, ${stop.name}`,
      href: `${routes.packing(spaceKey, tripId)}${roomQuery({ ...state, bag: stop.id, tray: null, pile: null })}`,
    };
  const onName = bag && <BagName key={bag.id} bag={bag} people={people} />;
  const upTo = (name: string, to: Partial<typeof state>) => ({
    label: `Back to ${name}`,
    href: `${routes.packing(spaceKey, tripId)}${roomQuery({ ...state, pile: null, ...to })}`,
  });
  // The way back from a spread out pile or a small bag; from a bag it is all.
  // It leads to the tray that was open there, if that is where it was tapped.
  const up =
    pile && bag
      ? upTo(`all of ${bag.name}`, {})
      : around &&
        upTo(
          around.name,
          state.tray === around.id ? { bag: ALL_BAGS } : { bag: around.id },
        );
  // On the everyone view the basics are personal: hers on a phone that knows
  // who uses it, else a wallet and an ID each.
  const starterFor =
    people.find((person) => person.id === state.who)?.id ??
    me?.id ??
    (state.who === "all" && people.length > 1 ? EACH_PERSON : null);

  // Not awaited: nobody waits for the weather to see their bag.
  const facts = readTripFacts(spaceKey, tripId);

  return (
    <RoomView state={state} scene={scene}>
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
        starts={trip.start_date}
        ends={trip.end_date}
        leg={leg}
        readAt={readAt}
        items={items}
        worn={leg === "out" ? worn : []}
        gone={notComing(listed, leg)}
        bags={bags}
        more={saved.filter(({ id }) => !onTrip.some((one) => one.id === id))}
      >
        <Adding people={people} me={me?.id ?? null} facts={facts}>
          <TitleBar
            spaceKey={spaceKey}
            tripId={tripId}
            title="Packing"
            one={
              pile && bag
                ? { name: pile, before: up, back: up }
                : around && bag
                  ? { name: bag.name, onName, before: up, back: up }
                  : {
                      name: stops[at].name,
                      onName,
                      back:
                        at > 0
                          ? upTo("all bags", { bag: stops[0].id })
                          : undefined,
                      before: beside("The bag before", stops[at - 1]),
                      after: beside("The next bag", stops[at + 1]),
                    }
            }
            line={
              pile
                ? `${onPile.packed} of ${onPile.total} in`
                : around
                  ? inSmall.total > 0
                    ? `${inSmall.packed} of ${inSmall.total} in`
                    : `In ${around.name}`
                  : leg === "home"
                    ? "To go home"
                    : bag
                      ? owner
                        ? `${owner}'s bag`
                        : "Shared bag"
                      : "The whole trip"
            }
            tools={
              <ViewMenu
                people={people}
                links={links}
                starts={trip.start_date}
              />
            }
            add={<AddItem starts={trip.start_date} />}
          />
          <PackingRoom
            people={people}
            me={me?.id ?? null}
            links={links}
            days={days}
            starts={trip.start_date}
            leftBehind={listed
              .filter(
                (item) => mayBeAtHome(item, trip) && !isWearing(item, onThem),
              )
              .map((item) => item.id)}
            more={
              <AddMore
                people={people}
                facts={facts}
                days={length}
                starts={trip.start_date}
                got={listed
                  .filter((item) => item.home_only)
                  .map((item) => item.name)}
              />
            }
            empty={<NothingYet people={people} who={starterFor} />}
          >
            <NotComing />
            <PetsPackingLink spaceKey={spaceKey} tripId={tripId} />
          </PackingRoom>
        </Adding>
        <WhichBag people={people} />
      </PackingSelection>
    </RoomView>
  );
}
