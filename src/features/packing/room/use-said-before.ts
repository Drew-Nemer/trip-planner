import { useEffect, useState, useSyncExternalStore } from "react";
import {
  currentToast,
  stopWaiting,
  subscribeToasts,
} from "@/components/kit/toast-store";

/**
 * Whether the notice that is up came before this part of the page did. Then it
 * stays where it is, or its Undo would jump away from the finger that reaches
 * for it. It doesn't wait for the next tap any more, though, since it may lie
 * over what just came.
 */
export function useSaidBefore(isShown: boolean): boolean {
  const said = useSyncExternalStore(
    subscribeToasts,
    () => currentToast()?.id ?? null,
    () => null,
  );
  const [came, setCame] = useState<{ isShown: boolean; id: number | null }>({
    isShown: false,
    id: null,
  });
  if (came.isShown !== isShown) setCame({ isShown, id: isShown ? said : null });
  useEffect(() => {
    if (came.id !== null) stopWaiting();
  }, [came.id]);
  return said !== null && said === came.id;
}
