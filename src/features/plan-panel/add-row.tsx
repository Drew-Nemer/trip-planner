"use client";

import {
  AlarmClock,
  Camera,
  Globe,
  House,
  type LucideIcon,
  MapPin,
  Phone,
  Plus,
  Route,
  StickyNote,
  Ticket,
} from "lucide-react";
import { useState } from "react";
import { Hanger } from "@/components/icons";
import { sendOnce } from "@/components/send-once";
import { deleteActivity } from "@/features/itinerary/actions";
import { addGetReady } from "@/features/itinerary/change-actions";
import { planKind } from "@/features/itinerary/kinds";
import { usePlanRun } from "@/features/itinerary/plan-notice";
import { addWayBack } from "@/features/travel/actions";
import { wayBackTitle } from "@/features/travel/way-back-title";
import { EditRow, LINE, Pick } from "./parts";
import type { OpenablePlan, PanelView, TripFacts } from "./types";
import { knowsTheWay } from "./way-row";

type ToAdd = { label: string; icon: LucideIcon; to: () => void };

/**
 * The last row of an opened plan: whatever has no row of its own yet. It says
 * what there is, and a tap unfolds it right there.
 */
export function AddRow({
  plan,
  trip,
  hasBooking,
  hasPlace,
  hasOutfit,
  onView,
}: {
  plan: OpenablePlan;
  trip: Pick<TripFacts, "spaceKey">;
  /** Whether each has a row already. */
  hasBooking: boolean;
  hasPlace: boolean;
  /** Something is worn for it. */
  hasOutfit: boolean;
  onView: (view: PanelView) => void;
}) {
  const [unfolded, setUnfolded] = useState(false);
  const run = usePlanRun();
  const { activity, timing, readyAt, back } = plan;

  /** Adds a plan of its own beside this one. */
  const addPlan = (
    said: string,
    /** Saves it under that id, once: see `sendOnce`. */
    add: (as: string) => Promise<string | null>,
    takeBack: (id: string) => Promise<unknown>,
  ) => {
    let added: string | null = null;
    setUnfolded(false);
    run(
      said,
      async () => {
        const what = { said, beside: activity.id };
        added = await sendOnce(activity.trip_id, [what], ([as]) => add(as));
        return added !== null;
      },
      async () => {
        if (added) await takeBack(added);
      },
    );
  };

  const isStay = activity.category === "lodging";
  const isDressedFor = planKind(activity).outfit !== "never";
  const readyFor = timing?.leaveBy ?? activity.start_time?.slice(0, 5);
  // Nobody writes a plan for it, and with more to come that day it is worth
  // one of its own. At the day's end it stands there by itself.
  const wayBack =
    back !== null && !back.ends && wayBackTitle(activity, back.way.to);
  const toAdd: ToAdd[] = [
    !activity.notes && {
      label: "Note",
      icon: StickyNote,
      to: () => onView("note"),
    },
    !hasBooking && {
      label: "Booking",
      icon: Ticket,
      to: () => onView("booking"),
    },
    !hasPlace && {
      label: isStay ? "Address" : "Place",
      icon: MapPin,
      to: () => onView("place"),
    },
    // Of a hotel these are worth asking for: somebody calls from the road.
    isStay &&
      hasBooking &&
      !activity.phone && {
        label: "Phone",
        icon: Phone,
        to: () => onView("contact"),
      },
    isStay &&
      hasBooking &&
      !activity.url && {
        label: "Website",
        icon: Globe,
        to: () => onView("contact"),
      },
    { label: "Picture", icon: Camera, to: () => onView("picture") },
    !knowsTheWay(activity) && {
      label:
        activity.category === "travel" ? "How you travel" : "Getting there",
      icon: Route,
      to: () => onView("getting"),
    },
    hasOutfit && {
      label: "Another outfit",
      icon: Hanger,
      to: () => onView("outfits"),
    },
    !readyAt &&
      readyFor &&
      isDressedFor && {
        label: "Get-ready time",
        icon: AlarmClock,
        to: () =>
          addPlan(
            "Added “Get ready” before it",
            (as) => addGetReady(trip.spaceKey, activity.id, readyFor, as),
            (id) => deleteActivity(trip.spaceKey, id),
          ),
      },
    wayBack && {
      label: "The way back",
      icon: House,
      to: () =>
        addPlan(
          `Added “${wayBack}” after it`,
          (as) => addWayBack(trip.spaceKey, activity.id, as),
          (id) => deleteActivity(trip.spaceKey, id),
        ),
    },
  ].filter((one) => typeof one === "object");

  if (!unfolded) {
    const words = toAdd.map(({ label }) => label).join(", ");
    return (
      <EditRow
        icon={Plus}
        title="Add"
        detail={words[0] + words.slice(1).toLowerCase()}
        onOpen={() => setUnfolded(true)}
      />
    );
  }
  return (
    <li className={`flex flex-wrap gap-2 pt-3 ${LINE}`}>
      {toAdd.map(({ label, icon, to }) => (
        <Pick key={label} icon={icon} onClick={to}>
          {label}
        </Pick>
      ))}
    </li>
  );
}
