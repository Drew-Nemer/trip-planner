import { Lightbulb, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import type { ComponentProps } from "react";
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
import { TitleBar } from "@/features/navigation/title-bar";
import { PlanPanels } from "@/features/plan-panel/plan-panels";
import { PlanViewSwitch } from "@/features/schedule/toolbar";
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

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
  searchParams: Promise<{
    outfits?: string;
    show?: string | string[];
    day?: string;
  }>;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export default async function PlanPage({ params, searchParams }: Props) {
  const { spaceKey, tripId } = await params;
  const search = await searchParams;
  const showOutfits = search.outfits !== "off";
  const show = readShow(search.show);
  const day = DAY.test(search.day ?? "") ? (search.day ?? null) : null;
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="Plan"
        tools={
          <PlanViewSwitch
            current="list"
            listHref={planLink(spaceKey, tripId, {
              show,
              outfits: showOutfits,
            })}
            boardHref={routes.board(spaceKey, tripId)}
            viewHref={(view) =>
              `${routes.schedule(spaceKey, tripId)}?view=${view}${showOutfits ? "" : "&outfits=off"}`
            }
            kinds={{
              current: show,
              choices: SHOW_VALUES.map((value) => ({
                value,
                label: SHOWS[value].tab,
                icon: <ShowIcon show={value} />,
                href: planLink(spaceKey, tripId, {
                  show: value,
                  outfits: showOutfits,
                }),
              })),
            }}
            outfits={{
              on: showOutfits,
              href: planLink(spaceKey, tripId, {
                show,
                outfits: !showOutfits,
              }),
            }}
          />
        }
        add={<AddPlan spaceKey={spaceKey} tripId={tripId} />}
      />
      <PlanPanels spaceKey={spaceKey} tripId={tripId}>
        <Days
          spaceKey={spaceKey}
          tripId={tripId}
          show={show}
          withLooks={showOutfits}
          openOn={day}
        />
      </PlanPanels>
    </>
  );
}

/** Both choices live in the address, so each link keeps the other. */
function planLink(
  spaceKey: string,
  tripId: string,
  to: { show: Show; outfits: boolean },
) {
  const query = new URLSearchParams();
  if (to.show !== "all") query.set("show", to.show);
  if (!to.outfits) query.set("outfits", "off");
  const text = query.toString();
  return `${routes.trip(spaceKey, tripId)}${text ? `?${text}` : ""}`;
}

async function Days(props: ComponentProps<typeof DayList>) {
  const adding = await addingTo(props.spaceKey, props.tripId);
  return (
    <AddInGap adding={adding}>
      <DayList {...props} />
    </AddInGap>
  );
}
