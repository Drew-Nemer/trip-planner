import { z } from "zod";
import type { PlanPhoto } from "@/lib/database.types";

/** A plan can keep one of each: what it looks like, and its ticket. */
export type PhotoKind = PlanPhoto["kind"];

export const photoKind = z.enum(["photo", "ticket"]);
