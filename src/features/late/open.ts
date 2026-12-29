/** The "Running late?" button, wherever the page has it. */
export const RUNNING_LATE_ID = "running-late";

/**
 * Opens "Running late?" the way its own button does. False when it is not on
 * the page, because they can't be late for anything now.
 */
export function openRunningLate(): boolean {
  const button = document.getElementById(RUNNING_LATE_ID);
  button?.click();
  return button !== null;
}
