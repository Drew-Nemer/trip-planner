"use client";

import { late } from "@/components/late";
import { NotHereYet } from "./not-here-yet";

/**
 * The list of what was told is only fetched once there is something on it,
 * with the drawings of things.
 */
export const fetchList = () => import("@/features/telling/check-list");
export const CheckList = late(
  () => fetchList().then((module) => module.CheckList),
  NotHereYet,
);
