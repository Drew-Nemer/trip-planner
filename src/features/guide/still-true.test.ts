import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { HOW_TOS, MARKERS, TOUR } from "./guides";

/**
 * Keeps the tour and the how-tos true while the app changes. They describe
 * controls that live in other folders, so whoever renames or removes one
 * finds out here, not from someone following a how-to that no longer works.
 *
 * Failed after your change? Put the marker on whatever does that job now, or
 * change the words in `guides.ts` to match the screen. If the control is gone
 * for good, take its step out.
 */

/** Names of buttons and labels the how-tos tell people to look for. */
const NAMES = [
  "Help and how-tos",
  "Keep as one plan",
  "See what to bring",
  "Trip settings",
  "Getting around",
  "Show",
  "Ideas",
  "Add a stop",
  "To-dos",
  "Save",
  "Pick this",
  "Stay",
  "Getting there",
  "Reschedule",
  "Skipped it",
  "Running late?",
  "Location",
  "Reminders",
  "Turn on reminders",
  "Late?",
  "Dress it",
  "Pets",
  "Profile",
  "Not this trip",
  "Path",
  "Now",
  "Calendar",
  "Bookings",
  "Paste a confirmation",
  "Change a plan",
  "Settle what’s open",
  "Add a picture of the ticket",
  "Add the booking",
  "Things to check",
  "It’s fine",
  "Add this trip to my calendar",
  "Undo",
  "One day",
  "Delete",
  "Deleted",
  "Bring back",
  "Each of us",
  "Pick several things",
  "Move to…",
  "Mark them packed too",
  "Add a bag",
  "Left to pack",
  "Wearing it there",
  "Pack to go home",
  "Pack up",
  "The rest is packed",
  "Everything’s in",
  "Souvenir",
  "Directions",
  "All trips",
  "Check my Gmail",
  "Match my plans",
  "Worn to",
  "Not for",
  "Invite someone",
  "Send the link",
  "Copy the invite",
  "New outfit",
  "By outfit",
  "Lock",
];

const SRC = join(process.cwd(), "src");

/** The app's own code: not the guide itself, not tests, not comments. */
const app = readdirSync(SRC, { recursive: true, encoding: "utf8" })
  .filter((file) => /\.tsx?$/.test(file) && !/\.test\.tsx?$/.test(file))
  .filter((file) => !file.startsWith(join("features", "guide")))
  .map((file) => readFileSync(join(SRC, file), "utf8"))
  .join("\n")
  .replace(/\/\*[\s\S]*?\*\//g, "")
  .replace(/^\s*\/\/.*$/gm, "");

const words = [TOUR, ...HOW_TOS]
  .flatMap((guide) => guide.steps.flatMap((step) => [step.title, step.body]))
  .join("\n");

/** Whether this is the whole of some text on screen, or all of it up to a name filled in. */
function onScreen(name: string) {
  const exact = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`["'\`>}]\\s*${exact}\\s*["'\`<{$]`).test(app);
}

describe("the guide and the app agree", () => {
  it.each(MARKERS)("some control is marked %s", (marker) => {
    // Written plainly, inside braces when only some rows carry it, or among
    // props that several tags share.
    expect(app).toMatch(
      new RegExp(`\\btour(?:=|": )(?:"${marker}"|\\{[^}]*"${marker}"[^}]*\\})`),
    );
  });

  it.each(NAMES)("“%s” is still what the app calls it", (name) => {
    expect(onScreen(name)).toBe(true);
  });

  it.each(NAMES)("“%s” is still something a how-to mentions", (name) => {
    expect(words).toContain(name);
  });
});
