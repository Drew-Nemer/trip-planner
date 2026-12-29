"use client";

import type { ReactNode } from "react";
import { useToday } from "@/components/use-today";
import type { Trip } from "@/lib/database.types";
import { packingIsUrgent } from "@/lib/packing-urgent";
import { tripWhen } from "./when";

type Span = Pick<Trip, "start_date" | "end_date">;

/**
 * "Friday, in 3 days", by the clock of the device showing it. `today` is the
 * day the server drew the page for, until the device has its say.
 */
export function TripWhen({
  trip,
  today,
}: {
  trip: Span;
  today: string | null;
}) {
  return tripWhen(trip, useToday() ?? today);
}

/** Shows `children`, what is still to pack, only once that is urgent. */
export function ToPack({
  trip,
  left,
  today,
  children,
}: {
  trip: Span;
  left: number;
  today: string | null;
  children: ReactNode;
}) {
  const day = useToday() ?? today;
  return left > 0 && day && packingIsUrgent(trip, day) ? children : null;
}
