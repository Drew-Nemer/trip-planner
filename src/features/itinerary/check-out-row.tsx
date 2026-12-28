import { DoorOpen } from "lucide-react";
import Link from "next/link";
import { PLAN_TINTS } from "@/components/icons";
import { OpenPlan } from "@/features/plan-panel/panel-host";
import type { Activity } from "@/lib/database.types";
import { formatTime } from "@/lib/dates";
import { routes } from "@/lib/routes";
import { DayRow, MomentMark, RowTime } from "./day-row";
import { stayName } from "./days";

/**
 * The line a stay puts on its last day. It is the stay itself seen from the
 * other end, so tapping it opens the stay, where the check-out time lives.
 */
export function CheckOutRow({
  stay,
  spaceKey,
  tripId,
}: {
  stay: Activity;
  spaceKey: string;
  tripId: string;
}) {
  return (
    <DayRow
      time={stay.end_time ? <RowTime at={stay.end_time} quiet /> : undefined}
      mark={
        <MomentMark icon={DoorOpen} tint={`icon-ink ${PLAN_TINTS.lodging}`} />
      }
    >
      <div className="flex items-start gap-1 pb-1">
        <OpenPlan
          id={stay.id}
          // With no time yet, adding it is the thing to do.
          view={stay.end_time ? "plan" : "edit"}
          className="as-typed min-h-11 min-w-0 flex-1 cursor-pointer pt-2 pb-3 text-left text-sm leading-snug"
        >
          <span className="font-semibold">
            Check out {stay.end_time && `by ${formatTime(stay.end_time)}`}
          </span>
          <span className="text-muted-foreground">
            {" "}
            · {stayName(stay.title)}
            {!stay.end_time && ", add the time"}
          </span>
        </OpenPlan>
        <Link
          href={routes.packing(spaceKey, tripId)}
          className="plan-link min-h-11 shrink-0"
        >
          Pack up
        </Link>
      </div>
    </DayRow>
  );
}
