/**
 * The way back from an outfit to the plan it was opened from. "Outfit" in an
 * opened plan leads to another page, and the panel can't stay open under it.
 * So the plan is remembered, and Back opens it again on the page it lay on.
 * Going to that page any other way, such as by the bar at the bottom, is
 * a new start and opens nothing.
 */
type Left = {
  planId: string;
  /** The page it was open on. */
  path: string;
  /** That page is out of sight, so what comes next is a return. */
  isAway: boolean;
  isBack: boolean;
};

let left: Left | null = null;

/** Called as somebody goes from an opened plan to what is worn for it. */
export function leavePlan(planId: string) {
  const path = window.location.pathname;
  left = { planId, path, isAway: false, isBack: false };
}

/** Called when the page with the plans is left. */
export function pageLeft() {
  if (left) left.isAway = true;
}

/**
 * Called for each page Back or Forward lands on, before it is drawn. The
 * router says so in `instrumentation-client.ts`: a listener of its own would
 * hear of it too late.
 */
export function wentBack(path: string) {
  if (left?.isAway && path === left.path) left.isBack = true;
}

/** Newer than TypeScript's list of what a browser has. */
type WithNavigation = {
  navigation?: {
    currentEntry: NavigationHistoryEntry | null;
    entries(): NavigationHistoryEntry[];
    traverseTo(key: string): unknown;
  };
};

/**
 * The step in the browser's history with the plan's page, while the outfit on
 * screen is the one opened from it. Panels leave steps of the same address.
 */
function stepWithPlan(): NavigationHistoryEntry | undefined {
  const { navigation } = window as WithNavigation;
  const now = navigation?.currentEntry;
  if (!left?.isAway || !now) return undefined;
  const before = navigation
    .entries()
    .slice(0, now.index)
    .findLast(({ url }) => url !== now.url);
  const isPlans = before?.url && new URL(before.url).pathname === left.path;
  return isPlans ? before : undefined;
}

/** Whether the arrow beside an outfit's name leads back to a plan. */
export function cameFromPlan(): boolean {
  return stepWithPlan() !== undefined;
}

/** Goes back to that plan. Returns false when there is none to go to. */
export function backToPlan(): boolean {
  const step = stepWithPlan();
  if (!step) return false;
  (window as WithNavigation).navigation?.traverseTo(step.key);
  return true;
}

/** Called when a page with plans is shown: the plan to open on it again. */
export function planToReopen(): string | null {
  if (!left?.isAway || window.location.pathname !== left.path) return null;
  const { planId, isBack } = left;
  left = null;
  return isBack ? planId : null;
}
