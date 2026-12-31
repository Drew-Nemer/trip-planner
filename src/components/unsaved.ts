type Field = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/** One that saves on the pick says so, and has nothing left to lose. */
const FIELDS = ":is(input, textarea, select):not([data-saves-itself])";
/** Boxes that are ticked. What they stand for never changes, only the tick. */
const TICKED = new Set(["checkbox", "radio"]);
/** Dictated and pasted words come without a key or a tap in the field. */
const TOUCHES = ["pointerdown", "keydown", "input"] as const;

/** What a field says now. Spaces around the words are not a change. */
export function saidBy(
  field: Pick<Field, "value" | "type"> & { checked?: boolean },
): string {
  return TICKED.has(field.type) ? String(field.checked) : field.value.trim();
}

/**
 * Knows whether closing a panel would lose something. It remembers what each
 * field said when the panel opened, or when a later field was first touched,
 * and compares. So a word that was typed and wiped again is no change, nor is
 * a line that was added and left the box empty, nor a value the app filled in
 * by itself while nobody had touched anything.
 */
export function watchTyping(panel: HTMLElement) {
  const first = new Map<Field, string>();
  let touched = false;

  const note = (field: Field) => {
    if (first.has(field)) return;
    const now = saidBy(field);
    const before = field.dataset.before ?? now;
    // Words put back after a page load are as unsaved as before it.
    if (before !== now) touched = true;
    first.set(field, before);
  };
  for (const field of panel.querySelectorAll<Field>(FIELDS)) note(field);

  const onFocus = ({ target }: Event) => {
    if (target instanceof Element && target.matches(FIELDS)) {
      note(target as Field);
    }
  };
  // A tap on a face or a color sets a field too, one nobody sees. The cross
  // that closes the panel stands outside the form and is no touch.
  const onTouch = ({ target }: Event) => {
    if (target instanceof Element && target.closest(`form, ${FIELDS}`)) {
      touched = true;
    }
  };
  panel.addEventListener("focusin", onFocus);
  for (const touch of TOUCHES) panel.addEventListener(touch, onTouch);

  return {
    /** Something someone typed or chose is not saved yet. */
    changed: () =>
      touched &&
      [...first].some(
        ([field, before]) => field.isConnected && saidBy(field) !== before,
      ),
    stop() {
      panel.removeEventListener("focusin", onFocus);
      for (const touch of TOUCHES) panel.removeEventListener(touch, onTouch);
    },
  };
}
