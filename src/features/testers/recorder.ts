import { localToday } from "@/components/use-today";
import { readStored, store } from "@/features/navigation/storage";
import { turn } from "./kept-switch";
import { panelOf, screenOf, whatIs } from "./names";
import type { Did, Step } from "./steps";
import { addStep, dropSteps, sendSteps } from "./waiting";

/** Steps go out together, this long after the first of them. */
const SEND_AFTER_MS = 45_000;
/** Away for longer, it is another visit. */
const VISIT_ENDS_MS = 30 * 60_000;
/** A finger that stays longer or moves further did not tap. */
const TAP_MS = 600;
const TAP_PX = 10;
const VISIT = "steps-visit";
/** As wide as a tablet, where the app has its bar at the top. */
const WIDE = "(min-width: 48rem)";

type Visit = { id: string; began: number; last: number; n: number };

/** Goes on with the visit under way, also after a page was loaded afresh. */
function nextInVisit(now: number): Visit {
  let kept: Visit | null = null;
  try {
    kept = JSON.parse(readStored("sessionStorage", VISIT) ?? "null");
  } catch {
    // A new one, then.
  }
  const visit =
    kept && now >= kept.last && now - kept.last < VISIT_ENDS_MS
      ? { ...kept, last: now, n: kept.n + 1 }
      : { id: crypto.randomUUID(), began: now, last: now, n: 1 };
  store("sessionStorage", VISIT, JSON.stringify(visit));
  return visit;
}

const openPanel = () =>
  [...document.querySelectorAll("dialog[open]")].at(-1) ?? null;

export type Recorder = {
  /** The address says something else now. */
  arrived: () => void;
  stop: () => void;
};

/**
 * Notes a tester's way through the app: the screens that come, what is
 * tapped and what is tapped in vain, the panels that open and close. Each is
 * a word from the list in `names.ts`. It hears no key and reads no field.
 *
 * It only listens, always before the app does and without changing what
 * happens, so nothing can depend on it.
 */
export function record(spaceKey: string): Recorder {
  let sending: ReturnType<typeof setTimeout> | undefined;
  let isBack = false;
  let panel = openPanel();
  let panelWord = panel ? panelOf(panel) : undefined;

  async function send() {
    clearTimeout(sending);
    sending = undefined;
    // Turned off on another phone, or no tester any more.
    if ((await sendSteps(spaceKey)) !== false) return;
    dropSteps(spaceKey);
    turn(spaceKey, false);
  }

  function note(did: Did, words: Pick<Step, "panel" | "what"> = {}) {
    const now = Date.now();
    const visit = nextInVisit(now);
    addStep(spaceKey, {
      visit: visit.id,
      n: visit.n,
      day: localToday(),
      at: now - visit.began,
      wide: window.matchMedia(WIDE).matches,
      did,
      screen: screenOf(location),
      panel: panelWord,
      ...words,
    });
    sending ??= setTimeout(send, SEND_AFTER_MS);
  }

  function lookAtPanels() {
    const now = openPanel();
    if (now === panel) return;
    const closed = panelWord;
    panel = now;
    panelWord = now ? panelOf(now) : undefined;
    if (now) note("panel");
    else note("shut", { panel: closed });
  }

  function clicked({ target }: MouseEvent) {
    if (!(target instanceof Element)) return;
    // The browser clicks the field of a label by itself, right after it.
    const label = target.closest("label");
    if (label?.control && !label.control.contains(target)) return;
    lookAtPanels();
    const { what, does } = whatIs(target, location);
    if (does) note("tap", { what });
  }

  // An iPhone says nothing of a click on what is no button, only of the
  // finger itself.
  let down: PointerEvent | null = null;
  const pressed = (event: PointerEvent) => {
    down = event.isPrimary && event.button === 0 ? event : null;
  };
  const scrolled = () => {
    down = null;
  };
  function lifted(event: PointerEvent) {
    const from = down;
    down = null;
    if (!from || !(event.target instanceof Element)) return;
    const moved = Math.hypot(event.x - from.x, event.y - from.y);
    if (moved > TAP_PX || event.timeStamp - from.timeStamp > TAP_MS) return;
    if (event.target.closest("label")) return;
    const { what, does } = whatIs(event.target, location);
    if (!does) note("nothing", { what });
  }

  const wentBack = () => {
    isBack = true;
  };
  const putAway = () => {
    if (document.hidden) void send();
  };

  const listening = new AbortController();
  const early = { capture: true, passive: true, signal: listening.signal };
  document.addEventListener("click", clicked, early);
  document.addEventListener("pointerdown", pressed, early);
  document.addEventListener("pointerup", lifted, early);
  document.addEventListener("pointercancel", scrolled, early);
  document.addEventListener("visibilitychange", putAway, early);
  window.addEventListener("popstate", wentBack, early);
  const panels = new MutationObserver(lookAtPanels);
  panels.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["open"],
  });

  return {
    arrived() {
      lookAtPanels();
      note(isBack ? "back" : "open");
      isBack = false;
    },
    stop() {
      listening.abort();
      panels.disconnect();
      clearTimeout(sending);
    },
  };
}
