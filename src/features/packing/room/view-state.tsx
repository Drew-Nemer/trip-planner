"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useTransition,
} from "react";
import { type RoomState, roomQuery } from "./state";

type Go = (change: Partial<RoomState>, how?: { push?: boolean }) => void;

const RoomContext = createContext<{ state: RoomState; go: Go } | null>(null);

/** Which bag is open and how it is shown, and the way to change either. */
export function useRoom() {
  const room = useContext(RoomContext);
  if (!room) throw new Error("Used outside RoomView");
  return room;
}

/**
 * Keeps the state of the screen in the address, so going back, reloading or
 * sharing it keeps what was open. A change shows at once and the address
 * follows behind it.
 */
export function RoomView({
  state,
  children,
}: {
  state: RoomState;
  children: ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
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
      // Another bag, or another way to look at this one, starts with it whole.
      const next = { ...wanted.current, pile: null, ...change };
      wanted.current = next;
      const href = `${pathname}${roomQuery(next)}`;
      startTransition(() => {
        show(next);
        if (push) router.push(href, { scroll: false });
        else router.replace(href, { scroll: false });
      });
    },
    [pathname, router, show],
  );
  const room = useMemo(() => ({ state: shown, go }), [shown, go]);
  return <RoomContext value={room}>{children}</RoomContext>;
}
