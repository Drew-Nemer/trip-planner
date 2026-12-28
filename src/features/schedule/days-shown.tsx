import { SlidingSegments } from "@/components/kit/motion";
import { VIEW_VALUES, VIEWS, type View } from "./layout";

/** How many days the calendar shows at once, inside the View panel. */
export function DaysShown({
  view,
  hrefs,
}: {
  view: View;
  /** Where each choice lives. */
  hrefs: Record<string, string>;
}) {
  return (
    <div className="mt-5 flex min-h-12 flex-wrap items-center justify-between gap-x-3 gap-y-2 border-t border-border pt-3">
      <span className="text-[15px] font-semibold">Days</span>
      <SlidingSegments
        label="Days on screen"
        value={view}
        options={VIEW_VALUES.map((value) => ({
          value,
          label: VIEWS[value].label,
          href: hrefs[value],
        }))}
      />
    </div>
  );
}
