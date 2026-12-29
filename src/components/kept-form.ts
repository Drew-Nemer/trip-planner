import { dropTyped, keepTyped, readTyped } from "./kept-typing";

type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** What is typed or picked from a list. Never a password or a file. */
const KEPT_TYPES = new Set([
  "text",
  "search",
  "tel",
  "url",
  "email",
  "number",
  "date",
  "time",
  "datetime-local",
  "textarea",
  "select-one",
]);

/** The fields to keep. `data-not-kept` on one, or around some, leaves it out. */
function fieldsOf(form: HTMLFormElement): Field[] {
  return ([...form.elements] as Field[]).filter(
    (field) =>
      field.name &&
      KEPT_TYPES.has(field.type) &&
      form.elements.namedItem(field.name) === field &&
      !field.closest("[data-not-kept]"),
  );
}

/**
 * Tells one form from all others: the page it is on, the panel it is in, and
 * what it said when it opened. So a new name typed for one to-do never shows
 * up in the next, nor over what someone else has saved in the meantime.
 */
function partOf(form: HTMLFormElement, opened: FormData): string {
  const said = [...opened].filter(([, value]) => typeof value === "string");
  const title = form.closest("dialog")?.querySelector("h2")?.textContent ?? "";
  return `form-${JSON.stringify([location.pathname, title, said])}`;
}

/** Keeps what the form says now and didn't when it opened. */
export function keepForm(form: HTMLFormElement, opened: FormData) {
  const typed = fieldsOf(form)
    .filter(
      ({ name, value }) =>
        value.trim() !== String(opened.get(name) ?? "").trim(),
    )
    .map(({ name, value }) => [name, value]);
  keepTyped(
    partOf(form, opened),
    typed.length > 0 ? JSON.stringify(typed) : "",
  );
}

export function dropForm(form: HTMLFormElement, opened: FormData) {
  dropTyped(partOf(form, opened));
}

/** Puts back what was typed in this form before the page was loaded. */
export function refillForm(form: HTMLFormElement, opened: FormData) {
  const kept = readTyped(partOf(form, opened));
  if (!kept) return;
  const typed = new Map<string, string>(JSON.parse(kept.text));
  for (const field of fieldsOf(form)) {
    const value = typed.get(field.name);
    if (value !== undefined && value !== field.value) type(field, value);
  }
}

/** Fills a field the way typing does, so that whatever follows it hears. */
function type(field: Field, value: string) {
  // For whether closing the panel would lose something: see `watchTyping`.
  field.dataset.before = field.value.trim();
  // React puts a setter of its own on each field, which hides the change.
  Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(field),
    "value",
  )?.set?.call(field, value);
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
}
