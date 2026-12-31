import { z } from "zod";
import { TRAVEL_MODE_VALUES } from "@/features/travel/modes";
import { blankable, day, id, text, time } from "@/lib/forms";
import { ACTIVITY_CATEGORY_VALUES, ACTIVITY_STATUS_VALUES } from "./categories";
import type { PlanBefore, PlanChange, PlanFields } from "./change-plan";

/** People paste links without the scheme; store them as working https links. */
export const link = z
  .string()
  .trim()
  .max(500)
  .transform((value) =>
    /^https?:\/\//i.test(value) ? value : `https://${value}`,
  )
  .pipe(z.url("That isn’t a web address."));

const goers = z.array(id).min(1).max(20).nullable();
const goesTo = z.enum(["stay", "home"]).nullable();
const placeAt = z.number().int().min(0).max(1439).nullable();

/** What a person may change about a plan, checked. Blank text is nothing. */
export const planChange: z.ZodType<PlanChange> = z
  .strictObject({
    title: text(120),
    category: z.enum(ACTIVITY_CATEGORY_VALUES),
    status: z.enum(ACTIVITY_STATUS_VALUES),
    day,
    start_time: time.nullable(),
    end_time: time.nullable(),
    end_day: day.nullable(),
    location: blankable(text(300)),
    arrives_at: blankable(text(300)),
    goes_to: goesTo,
    url: blankable(link),
    phone: blankable(text(40)),
    confirmation: blankable(text(80)),
    entry: blankable(text(120)),
    entry_ready: z.boolean(),
    cancel_day: day.nullable(),
    cancel_time: time.nullable(),
    notes: blankable(text(2000)),
    travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
    travel_minutes: z.number().int().min(0).max(1440).nullable(),
    spare_minutes: z.number().int().min(0).max(720).nullable(),
    leave_at: time.nullable(),
    goers,
    place_at: placeAt,
  })
  .partial();

/** The same as the database had it, for putting back. */
const asItWas: z.ZodType<Partial<PlanFields>> = z
  .strictObject({
    title: z.string().min(1).max(200),
    category: z.enum(ACTIVITY_CATEGORY_VALUES),
    status: z.enum(ACTIVITY_STATUS_VALUES),
    day,
    start_time: time.nullable(),
    end_time: time.nullable(),
    end_day: day.nullable(),
    location: z.string().max(300).nullable(),
    arrives_at: z.string().max(300).nullable(),
    goes_to: goesTo,
    // Never anything a tap could run.
    url: z
      .string()
      .regex(/^https?:\/\//i)
      .max(600)
      .nullable(),
    phone: z.string().max(40).nullable(),
    confirmation: z.string().max(80).nullable(),
    entry: z.string().max(120).nullable(),
    entry_ready: z.boolean(),
    cancel_day: day.nullable(),
    cancel_time: time.nullable(),
    notes: z.string().max(2000).nullable(),
    travel_mode: z.enum(TRAVEL_MODE_VALUES).nullable(),
    travel_minutes: z.number().nullable(),
    spare_minutes: z.number().nullable(),
    leave_at: time.nullable(),
    goers,
    place_at: placeAt,
    skipped_from: z.enum(["idea", "planned", "booked", "done"]).nullable(),
    on_shelf: z.boolean(),
  })
  .partial();

export const planBefore: z.ZodType<PlanBefore> = z
  .array(
    z.object({
      id,
      was: asItWas,
      is: asItWas.optional(),
      quiet: z.boolean().optional(),
    }),
  )
  // Each change while a plan is open is one of them.
  .max(500);
