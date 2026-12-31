"use client";

import { CircleAlert } from "lucide-react";
import { Toast } from "radix-ui";
import {
  type RefObject,
  useEffect,
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import {
  countPanels,
  inFront,
  keepClear,
  onStage,
  type Side,
  sideNow,
} from "./toast-place";
import {
  backAfter,
  currentToast,
  dismissToast,
  leaveToastBehind,
  stopWaiting,
  subscribeToasts,
  type ToastAction,
  type ToastItem,
  wentOn,
} from "./toast-store";

export { dismissToast, toast, toastUndo } from "./toast-store";

/** A thumb already on its way down meant what was there before the notice. */
const IGNORES_MS = 500;
/** A finger that moved further than this was scrolling, not tapping. */
const STILL = 10;
/** Keys that change nothing on the page by themselves. */
const QUIET_KEYS = new Set(["Tab", "Shift", "Control", "Alt", "Meta"]);

const lift = (list: HTMLElement | null) => {
  // A panel that is just being taken away has nothing to stand on: the notice
  // goes back to the page in a moment, and is lifted there.
  if (!list?.isConnected || !list.showPopover) return;
  if (!list.matches(":popover-open")) list.showPopover();
};

/** Holds the list of notices, and is carried about the page with it. */
function makeHolder() {
  if (typeof document === "undefined") return null;
  const holder = document.createElement("div");
  holder.style.display = "contents";
  return holder;
}
const never = () => () => {};

/**
 * Where the notice stands: see `toast-place.ts`. An open panel covers the page
 * and mutes all that is behind it, so the notice joins the panel in front, and
 * goes back to the page when that one closes. As a popover it is lifted over
 * the panel and keeps to the screen, whatever the panel looks like.
 *
 * The list is made once and then carried along, also while there is no notice.
 * Radix takes in a new list only within a transition, and React holds that one
 * back while anything is being saved: on a slow line the notice of what was
 * just done came seconds late.
 */
function useStand(isUp: boolean, side: Side) {
  const [holder] = useState(makeHolder);
  const list = useRef<HTMLOListElement>(null);
  const place = useSyncExternalStore(
    isUp ? onStage : never,
    () => (isUp ? inFront() : null),
    () => null,
  );
  useLayoutEffect(() => {
    if (!holder || !list.current) return;
    if (!place) return holder.remove();
    if (holder.parentNode !== place) place.append(holder);
    lift(list.current);
    return keepClear(list.current, side);
  }, [holder, place, side]);
  return { holder, list };
}

/**
 * Lets the notice go once people went on. It has waited for their next tap,
 * and leaves a moment after that. When the tap opens another panel it goes at
 * once: it would lie over what is new there. For another page
 * `instrumentation-client.ts` does it.
 */
function useLeftBehind(id: number) {
  // biome-ignore lint/correctness/useExhaustiveDependencies: a tap that began before this notice came is not about it
  useEffect(() => {
    let count = countPanels();
    const stop = onStage(() => {
      const before = count;
      count = countPanels();
      if (count > before) leaveToastBehind();
    });
    let pressed: { x: number; y: number } | null = null;
    const isElsewhere = ({ target }: Event) =>
      target instanceof Element && !target.closest("[data-notice]");
    const down = (event: PointerEvent) => {
      if (!isElsewhere(event)) return;
      wentOn();
      pressed = { x: event.clientX, y: event.clientY };
    };
    const up = ({ clientX, clientY }: PointerEvent) => {
      if (!pressed) return;
      const moved = Math.hypot(clientX - pressed.x, clientY - pressed.y);
      pressed = null;
      if (moved <= STILL) stopWaiting();
    };
    const cancel = () => {
      pressed = null;
    };
    const typed = (event: KeyboardEvent) => {
      if (QUIET_KEYS.has(event.key) || !isElsewhere(event)) return;
      wentOn();
      stopWaiting();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", cancel, true);
    document.addEventListener("keydown", typed, true);
    return () => {
      stop();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", cancel, true);
      document.removeEventListener("keydown", typed, true);
    };
  }, [id]);
}

/** Lets an Undo go that people come back to after a while in another app. */
function useWhileAway() {
  useEffect(() => {
    const isAway = () => document.visibilityState === "hidden";
    let since = isAway() ? Date.now() : null;
    const turned = () => {
      if (isAway()) since = Date.now();
      else if (since !== null) backAfter(Date.now() - since);
    };
    document.addEventListener("visibilitychange", turned);
    return () => document.removeEventListener("visibilitychange", turned);
  }, []);
}

/**
 * For Packing, which still draws its own notice, so that there is only ever
 * one: it takes the place of the one here, and goes when a new one comes.
 */
export function useOnlyNotice(notice: object | null, hide: () => void) {
  const onNew = useEffectEvent(() => {
    if (currentToast()) hide();
  });
  useEffect(() => {
    if (!notice) return;
    dismissToast();
    return subscribeToasts(() => onNew());
  }, [notice]);
}

/** Whether people use the keyboard just now, and not a finger or a mouse. */
let isByKeys = false;
function useWatchKeys() {
  useEffect(() => {
    const keys = () => {
      isByKeys = true;
    };
    const pointer = () => {
      isByKeys = false;
    };
    document.addEventListener("keydown", keys, true);
    document.addEventListener("pointerdown", pointer, true);
    return () => {
      document.removeEventListener("keydown", keys, true);
      document.removeEventListener("pointerdown", pointer, true);
    };
  }, []);
}

/**
 * With the keyboard: something deleted or moved takes along the button that
 * did it, and the place on the page with it. Undo is the next thing wanted, so
 * it gets the focus, but only when nothing else has it.
 */
function useKeepsPlace(button: RefObject<HTMLButtonElement | null>) {
  useEffect(() => {
    const claim = () => {
      const active = document.activeElement;
      if (isByKeys && (!active || active === document.body)) {
        button.current?.focus();
      }
    };
    claim();
    // Again once the page has finished redrawing.
    const later = [setTimeout(claim, 150), setTimeout(claim, 500)];
    return () => later.forEach(clearTimeout);
  }, [button]);
}

function Strip({ item, side }: { item: ToastItem; side: Side }) {
  const undo = useRef<HTMLButtonElement>(null);
  const [isNew, setNew] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setNew(false), IGNORES_MS);
    return () => clearTimeout(timer);
  }, []);
  useLeftBehind(item.id);
  useWhileAway();
  useKeepsPlace(undo);

  const press = ({ label, onClick }: ToastAction, isUndo: boolean) => (
    <Toast.Action altText={label} asChild>
      <button
        ref={isUndo ? undo : undefined}
        type="button"
        className="press min-h-11 shrink-0 cursor-pointer rounded-full bg-background/15 px-4 font-semibold hover:bg-background/25"
        onClick={() => void onClick()}
      >
        {label}
      </button>
    </Toast.Action>
  );

  return (
    <Toast.Root
      data-notice
      duration={item.isWaiting ? Number.POSITIVE_INFINITY : item.duration}
      type={item.tone === "problem" ? "foreground" : "background"}
      onOpenChange={(open) => {
        if (!open) dismissToast(item.id);
      }}
      className={cn(
        "as-typed flex min-h-14.5 animate-in items-center gap-1.5 rounded-2xl bg-foreground py-1.5 pr-2 pl-4 text-sm font-medium text-background shadow-lg duration-200 fade-in-0 data-[swipe=cancel]:translate-y-0 data-[swipe=cancel]:transition-transform data-[swipe=move]:translate-y-(--radix-toast-swipe-move-y)",
        // Nothing lies over the place something is carried to.
        "[:root:has([data-carrying])_&]:invisible",
        side === "foot" ? "slide-in-from-bottom-3" : "slide-in-from-top-3",
        !isNew && "pointer-events-auto",
      )}
    >
      {item.tone === "problem" && (
        <CircleAlert className="size-4 shrink-0" aria-hidden />
      )}
      {/* Shown whole: a longer notice wraps instead of being cut. */}
      <Toast.Title className="mr-1.5 line-clamp-4 min-w-0 flex-1 py-0.5 leading-5 wrap-anywhere">
        {item.text}
      </Toast.Title>
      {item.more && press(item.more, false)}
      {item.action && press(item.action, true)}
    </Toast.Root>
  );
}

/**
 * Draws the app's notices. Mounted once, near the root of the page. There is
 * one place and one look for all of them: a dark strip just above the menu,
 * with Undo at its right. While a panel, a drawer or a line to type in is open
 * down there it stands at the head of the page. One with something to press
 * waits for the next tap, and a swipe towards the edge sends it away. An Undo
 * also goes when people were in another app for five minutes.
 *
 * It is built on the Toast piece already inside the radix-ui package, so it
 * adds nothing to install. `toast()` takes the same arguments as Sonner's,
 * should the app ever move to it.
 */
export function Toaster({ className }: { className?: string }) {
  const item = useSyncExternalStore(subscribeToasts, currentToast, () => null);
  const isUp = item !== null;
  const side = useSyncExternalStore(
    isUp ? onStage : never,
    () => (isUp ? sideNow() : "foot"),
    () => "foot" as const,
  );
  const { holder, list } = useStand(isUp, side);
  // The server knows of no notices, so the first look at the page has none.
  const isLive = useSyncExternalStore(
    never,
    () => true,
    () => false,
  );
  useWatchKeys();
  if (!isLive || !holder) return null;
  return (
    <Toast.Provider
      swipeDirection={side === "foot" ? "down" : "up"}
      label="Notice"
    >
      {item && <Strip key={item.id} item={item} side={side} />}
      {createPortal(
        <Toast.Viewport
          popover="manual"
          ref={list}
          className={cn(
            "pointer-events-none fixed inset-x-2.5 z-[60] m-0 mx-auto flex w-auto max-w-md list-none flex-col overflow-visible border-0 bg-transparent p-0 outline-none",
            side === "foot"
              ? "top-auto bottom-[calc(max(var(--frame-bottom),var(--covered,0px),var(--row-top,0px))+0.625rem)] lg:bottom-[calc(var(--tray,0rem)+1.5rem)]"
              : "top-[calc(var(--frame-top)+var(--pushed,0px)+0.625rem)] bottom-auto",
            className,
          )}
        />,
        holder,
      )}
    </Toast.Provider>
  );
}
