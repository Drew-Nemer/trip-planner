import { useCallback, useEffect, useRef } from "react";

/**
 * Makes the phone's Back close what is open over the page, instead of
 * leaving the page. Opening adds a step to the history that shows the same
 * page, and Back takes that step off again.
 *
 * Returns what to call once it has closed some other way, so that the added
 * step goes too. Following a link from it should replace the page (`replace`)
 * for the same reason.
 */
export function useBackCloses(
  open: boolean,
  /** Closes it. False when it has to stay, with something not saved yet. */
  close: () => Promise<boolean>,
) {
  const onBack = useRef(close);
  useEffect(() => {
    onBack.current = close;
  });
  /** The address of the step added, while it is there. */
  const added = useRef<string | null>(null);

  useEffect(() => {
    if (!open) return;
    const add = () => {
      // The router's own notes stay on it, or it would load the page anew.
      window.history.pushState(window.history.state, "");
      added.current = window.location.href;
    };
    if (added.current === null) add();
    const back = async () => {
      if (added.current === null) return;
      added.current = null;
      if (!(await onBack.current())) add();
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [open]);

  return useCallback(() => {
    const here = added.current === window.location.href;
    added.current = null;
    if (here) window.history.back();
  }, []);
}
