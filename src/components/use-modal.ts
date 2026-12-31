import { type SyntheticEvent, useEffect, useRef } from "react";
import { closeOnBack } from "./back-closes";
import { forgetTap, settleTaps } from "./double-tap";
import { watchPull } from "./kit/motion/panel-pull";

/** The panel that is asked to close because a finger has pulled it down. */
let pulled: EventTarget | null = null;

/**
 * Opens a `<dialog>` over the page for as long as `showing` is true, and
 * closes it when its page is left. A page you leave stays in the document,
 * hidden, and a dialog left open on it would go on blocking every tap on the
 * page you went to.
 *
 * Back asks it to close, as Escape does, so `onCancel` hears of both. So does
 * a finger that pulls it down: see `isPulledDown`.
 */
export function useModal(showing = true) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const panel = dialog.current;
    if (!showing || !panel) return;
    panel.showModal();
    settleTaps();
    const forget = closeOnBack(() => panel.requestClose());
    const askToClose = () => {
      pulled = panel;
      panel.requestClose();
      pulled = null;
    };
    // A pull is no tap, so what opened the panel can be tapped again at once.
    const letGo = watchPull(panel, askToClose, forgetTap);
    return () => {
      forget();
      letGo();
      panel.close();
      settleTaps();
    };
  }, [showing]);
  return dialog;
}

/**
 * Whether `onCancel` hears of a pull down. For a panel where Escape and Back
 * go one step back in it: a pull closes all of it, as the X does.
 */
export const isPulledDown = (event: SyntheticEvent<HTMLDialogElement>) =>
  event.currentTarget === pulled;

/**
 * Whether a close event says that this very dialog is now closed. React also
 * reports the closing of a dialog opened from inside it, and the event can
 * arrive after the dialog was opened again.
 */
export function hasClosed(event: SyntheticEvent<HTMLDialogElement>) {
  return event.target === event.currentTarget && !event.currentTarget.open;
}
