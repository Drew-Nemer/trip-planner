import { z } from "zod";
import { day } from "@/lib/forms";
import { partOf } from "./place";

/** A day and a place in it, and the words for that part of the day. */
export function inDay(onDay: string, place: number) {
  const at = z.number().min(0).lt(2880).parse(place);
  return { day: day.parse(onDay), day_place: at, time_of_day: partOf(at) };
}
