import { z } from "zod";
import { readChanged } from "./changed-fields";
import { SENT_AS } from "./sent-as";

/** What every form action reports back to the form that called it. */
export type ActionResult = { ok: true } | Failure;
export type Failure = { ok: false; error: string };

export const ok: ActionResult = { ok: true };

/** For a change to something that was deleted on another phone meanwhile. */
export function deletedMeanwhile(what: string): Failure {
  return {
    ok: false,
    error: `This ${what} was deleted on another device, so there is nothing to save to. What you typed is still here to copy.`,
  };
}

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
export const point = z.strictObject({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

/**
 * Validates a submitted form against a schema. Returns the parsed values, or
 * a result naming the first field that failed, ready to hand back to the form.
 *
 * To add something, use `data`, and `as` for the id it was sent with (see
 * `addOnce`). To edit something, write only `changes`, so
 * that what someone else changed meanwhile is kept. It is null when nothing
 * was changed.
 */
export function parseForm<T extends z.ZodObject>(
  schema: T,
  formData: FormData,
):
  | {
      data: z.infer<T>;
      changes: Partial<z.infer<T>> | null;
      changed: (field: keyof z.infer<T> & string) => boolean;
      as: string | undefined;
    }
  | { failure: Failure } {
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (parsed.success) {
    const changed = readChanged(formData);
    const changes = Object.entries(parsed.data).filter(([name]) =>
      changed(name),
    );
    return {
      data: parsed.data,
      changes:
        changes.length > 0
          ? (Object.fromEntries(changes) as Partial<z.infer<T>>)
          : null,
      changed,
      // A page from before the app was updated sends none.
      as: id.safeParse(formData.get(SENT_AS)).data,
    };
  }
  const issue = parsed.error.issues[0];
  const field = String(issue.path[0] ?? "form").replaceAll("_", " ");
  return {
    failure: { ok: false, error: `Check the ${field} field: ${issue.message}` },
  };
}
