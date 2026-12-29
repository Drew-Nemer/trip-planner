import { Lightbulb, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import { PLAN_ICONS, PLAN_TINTS } from "@/components/icons";
import { AddInGap } from "@/features/add-plan/add-in-gap";
import { DayList } from "@/features/day-list/day-list";
import { AddPlan, addingTo } from "@/features/itinerary/add-plan";
import {
  readShow,
  SHOW_VALUES,
  SHOWS,
  type Show,
} from "@/features/itinerary/show";
import { TripTools } from "@/features/navigation/trip-tools";
import { readDay } from "@/features/navigation/trip-views";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { OutfitsLayer } from "@/features/schedule/view-button";
import { IdeasShelf } from "@/features/shelf/ideas-shelf";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Plan" };

/** The colour of a kind is worn by its icon, in the View panel as on its plans. */
const SHOW_ICONS: Partial<Record<Show, { icon: LucideIcon; tint: string }>> = {
  stays: { icon: PLAN_ICONS.lodging, tint: PLAN_TINTS.lodging },
  travel: { icon: PLAN_ICONS.travel, tint: PLAN_TINTS.travel },
  food: { icon: PLAN_ICONS.food, tint: PLAN_TINTS.food },
  todo: { icon: PLAN_ICONS.activity, tint: PLAN_TINTS.activity },
  maybe: { icon: Lightbulb, tint: PLAN_TINTS.photo },
};

function ShowIcon({ show }: { show: Show }) {
  const found = SHOW_ICONS[show];
  if (!found) return null;
  const { icon: Icon, tint } = found;
  return <Icon className={`size-4 icon-ink ${tint}`} aria-hidden />;
}

/** The trip's calendar at its closest: its days one below the other. */
export default async function PlanPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    day?: string;
    outfits?: string;
    show?: string | string[];
  }>;
}) {
  const { spaceKey, tripId } = await params;
  const search = await searchParams;
  // A layer that can be switched off, to read the plan as a plain itinerary.
  const outfits = search.outfits !== "off";
  // One kind of plan at a time: only the stays, only the travel.
  const show = readShow(search.show);
  const day = readDay(search.day);
  /** Both choices live in the address, so each link keeps the other. */
  const planLink = (to: { show?: Show; outfits?: boolean }) => {
    const next = { show, outfits, ...to };
    const query = new URLSearchParams();
    if (next.show !== "all") query.set("show", next.show);
    if (!next.outfits) query.set("outfits", "off");
    const text = query.toString();
    return `${routes.trip(spaceKey, tripId)}${text && `?${text}`}`;
  };

  return (
    <PlanPanels spaceKey={spaceKey} tripId={tripId}>
      <AddInGap adding={await addingTo(spaceKey, tripId)}>
        <IdeasShelf spaceKey={spaceKey} tripId={tripId}>
          <DayList
            spaceKey={spaceKey}
            tripId={tripId}
            show={show}
            withLooks={outfits}
            openOn={day}
            tools={
              <TripTools
                spaceKey={spaceKey}
                tripId={tripId}
                look="calendar"
                days={1}
                kinds={{
                  current: show,
                  choices: SHOW_VALUES.map((value) => ({
                    value,
                    label: SHOWS[value].tab,
                    icon: <ShowIcon show={value} />,
                    href: planLink({ show: value }),
                  })),
                }}
              >
                <OutfitsLayer
                  on={outfits}
                  href={planLink({ outfits: !outfits })}
                />
              </TripTools>
            }
            add={<AddPlan spaceKey={spaceKey} tripId={tripId} day={day} />}
          />
        </IdeasShelf>
      </AddInGap>
    </PlanPanels>
  );
}
