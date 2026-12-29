import type { ReminderKind } from "@/lib/database.types";

/** The few things a phone can be told about, in the order they are shown. */
export const REMINDER_KINDS = [
  "leave",
  "evening",
  "ready",
] as const satisfies readonly ReminderKind[];

/** What a phone hears until someone picks for themselves. */
export const USUAL_KINDS: ReminderKind[] = ["leave", "evening"];

export const KIND_WORDS: Record<ReminderKind, { name: string; when: string }> =
  {
    leave: {
      name: "Time to leave",
      when: "10 minutes before, with how far it is",
    },
    evening: {
      name: "The evening before",
      when: "At 8 PM: when to leave, and what isn’t packed when you move on",
    },
    ready: {
      name: "Time to get ready",
      when: "10 minutes before, with the look you picked",
    },
  };
