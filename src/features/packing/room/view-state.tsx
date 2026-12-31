"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useSyncExternalStore,
  useTransition,
} from "react";
import { isConnected } from "@/components/connection";
import { useStaysPut } from "@/components/use-stays-put";
import type { Scene } from "@/features/pictures/scenery";
import { inAddress, type RoomState, roomQuery } from "./state";

type Go = (change: Partial<RoomState>, how?: { push?: boolean }) => void;

const RoomContext = createContext<{
  state: RoomState;
  go: Go;
  scene: Scene;
} | null>(null);

/** Which bag is open and how it is shown, and the way to change either. */
export function useRoom() {
  const room = useContext(RoomContext);
  if (!room) throw new Error("Used outside RoomView");
  return room;
}

/** The place this trip goes to, or null outside the page itself. */
export const useRoomScene = () => useContext(RoomContext)?.scene ?? null;

const never = () => () => {};
/** Whether the page has taken over from the text the server sent. */
const useTakenOver = () =>
  useSyncExternalStore(
    never,
    () => true,
    () => false,
  );

/**
 * Keeps the state of the screen in the address, so going back, reloading or
 * sharing it keeps what was open. A change shows at once and the address
 * follows behind it.
 *
 * With no signal the page is a saved copy, made for the bag alone. Everything
 * is on it, so how to show that is read from the address here.
 */
export function RoomView({
  state: served,
  scene,
  children,
}: {
  state: RoomState;
  /** What is outside the window. */
  scene: Scene;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const search = useSearchParams();
  const takenOver = useTakenOver();
  useStaysPut();
  const state = useMemo(
    () => (takenOver ? inAddress(served, search) : served),
    [takenOver, served, search],
  );
  const [shown, show] = useOptimistic(state);
  const [, startTransition] = useTransition();
  // What was asked for last, which can be ahead of the page while it loads:
  // two quick choices then both count.
  const wanted = useRef(state);
  useEffect(() => {
    wanted.current = state;
  }, [state]);

  const go = useCallback<Go>(
    (change, { push = false } = {}) => {
      const next = {
        ...wanted.current,
        // Another bag, or another way to look at this one, starts with it whole.
        pile: null,
        ...(change.bag && { tray: null }),
        ...change,
      };
      wanted.current = next;
      const href = `${pathname}${roomQuery(next)}`;
      const write = () =>
        window.history[push ? "pushState" : "replaceState"](null, "", href);
      if (!isConnected() && next.bag === state.bag) return write();
      startTransition(() => {
        // What lies in a tray is on this page already, so nothing is loaded.
        if (Object.keys(change).join() === "tray") {
          show(next);
          return write();
        }
        show(next);
        if (push) router.push(href, { scroll: false });
        else router.replace(href, { scroll: false });
      });
    },
    [pathname, router, show, state.bag],
  );
  const room = useMemo(() => ({ state: shown, go, scene }), [shown, go, scene]);
  return <RoomContext value={room}>{children}</RoomContext>;
}
