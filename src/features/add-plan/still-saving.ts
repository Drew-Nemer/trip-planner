import { useEffect, useRef, useState } from "react";
import { dismissToast, toast } from "@/components/kit/toast-store";
import { SLOW_MS } from "@/components/use-lasting";

/** Something is sent. Gives back what ends that, told whether it worked. */
export type OnSending = (what: string) => (worked: boolean) => void;

/** What to say while these take their time. Null while nothing does. */
export function stillSaving(slow: string[]): string | null {
  const [first, ...others] = slow;
  if (!first) return null;
  const more = others.length > 0 ? ` and ${others.length} more` : "";
  return `Still saving ${first}${more}`;
}

/**
 * What the panel has sent and not heard of for a while. On a slow line the
 * words have long left the panel, so it says what became of them: `says` is
 * for the panel while it is open, and the strip on the page has it once that
 * is closed.
 *
 * It counts each save by itself. A transition lasts until the page is read
 * again and the next save is through as well, long after this one is saved.
 * For the same reason nothing is set while one starts: it would only show
 * once that is over.
 */
export function useStillSaving(isOpen: boolean) {
  const [slow, setSlow] = useState<{ id: number; what: string }[]>([]);
  const lastId = useRef(0);
  const says = stillSaving(slow.map(({ what }) => what));

  useEffect(() => {
    if (isOpen || !says) return;
    const strip = toast(says, { duration: Number.POSITIVE_INFINITY });
    return () => dismissToast(strip);
  }, [isOpen, says]);

  function begin(what: string) {
    lastId.current += 1;
    const id = lastId.current;
    const timer = setTimeout(
      () => setSlow((now) => [...now, { id, what }]),
      SLOW_MS,
    );
    return () => {
      clearTimeout(timer);
      setSlow((now) => now.filter((one) => one.id !== id));
    };
  }
  return { says: isOpen ? says : null, begin };
}
