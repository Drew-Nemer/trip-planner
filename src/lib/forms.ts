import { z } from "zod";

/** What every form action reports back to the form that called it. */
export type ActionResult = { ok: true } | { ok: false; error: string };

export const ok: ActionResult = { ok: true };

/** A form field that may be left blank; blank is stored as null. */
export function blankable<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) =>
      typeof value === "string" && value.trim() === "" ? null : value,
    schema.nullable(),
  );
}

export const text = (max: number) => z.string().trim().min(1).max(max);
export const day = z.iso.date();
export const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/);
export const id = z.uuid();

/**
 * Validates a submitted form against a schema. Returns the parsed values, or
 * a result naming the first field that failed, ready to hand back to the form.
 */
export function parseForm<T extends z.ZodType>(
  schema: T,
  formData: FormData,
): { data: z.infer<T> } | { failure: ActionResult } {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (parsed.success) return { data: parsed.data };
  const issue = parsed.error.issues[0];
  const field = String(issue.path[0] ?? "form").replaceAll("_", " ");
  return {
    failure: { ok: false, error: `Check the ${field} field: ${issue.message}` },
  };
}
