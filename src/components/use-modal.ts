import { type SyntheticEvent, useEffect, useRef } from "react";

/**
 * Opens a `<dialog>` over the page for as long as `showing` is true, and
 * closes it when its page is left. A page you leave stays in the document,
 * hidden, and a dialog left open on it would go on blocking every tap on the
 * page you went to.
 */
export function useModal(showing = true) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!showing || !panel) return;
    panel.showModal();
    return () => panel.close();
  }, [showing]);
  return dialog;
}

/**
 * Whether a close event says that this very dialog is now closed. React also
 * reports the closing of a dialog opened from inside it, and the event can
 * arrive after the dialog was opened again.
 */
export function hasClosed(event: SyntheticEvent<HTMLDialogElement>) {
  return event.target === event.currentTarget && !event.currentTarget.open;
}
