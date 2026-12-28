import { LayoutList, Luggage, Users } from "lucide-react";
import { ViewButton } from "@/features/schedule/view-button";
import { routes } from "@/lib/routes";
import { type PackingView, packingQuery } from "./group";

const VIEWS = [
  { value: "list", label: "By kind", picture: <LayoutList aria-hidden /> },
  { value: "bags", label: "By bag", picture: <Luggage aria-hidden /> },
  { value: "people", label: "By person", picture: <Users aria-hidden /> },
] as const;

/** The packing list by kind of thing, bag or person, behind one View button. */
export function PackingViewSwitch({
  spaceKey,
  tripId,
  ...shown
}: {
  spaceKey: string;
  tripId: string;
} & Parameters<typeof packingQuery>[0] & { view: PackingView }) {
  return (
    <ViewButton
      tour="packing-views"
      current={shown.view}
      choices={VIEWS.map((choice) => ({
        ...choice,
        href: `${routes.packing(spaceKey, tripId)}${packingQuery({ ...shown, view: choice.value })}`,
        push: false,
      }))}
    />
  );
}
