import { readStored, store } from "@/features/navigation/storage";
import {
  AT_ONCE,
  type Step,
  type StepsAnswer,
  stepsAddress,
  WAITING,
} from "./steps";

/** The steps still on this phone, because they come in batches or the signal is gone. */

const keyOf = (spaceKey: string) => `steps:${spaceKey}`;

function read(spaceKey: string): Step[] {
  try {
    const kept = JSON.parse(readStored("localStorage", keyOf(spaceKey)) ?? "");
    return Array.isArray(kept) ? kept : [];
  } catch {
    return [];
  }
}

const write = (spaceKey: string, steps: Step[]) =>
  store("localStorage", keyOf(spaceKey), JSON.stringify(steps));

/** Without signal for long, the oldest make room. */
export const addStep = (spaceKey: string, step: Step) =>
  write(spaceKey, [...read(spaceKey), step].slice(-WAITING));

export const dropSteps = (spaceKey: string) => write(spaceKey, []);

const nameOf = ({ visit, n }: Step) => `${visit} ${n}`;

let isSending = false;

/** Sends what waits. Says whether to go on, or null when nobody answered. */
export async function sendSteps(spaceKey: string): Promise<boolean | null> {
  const steps = read(spaceKey).slice(0, AT_ONCE);
  if (steps.length === 0 || isSending) return null;
  isSending = true;
  try {
    const response = await fetch(stepsAddress(spaceKey), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ steps }),
      // The app may be put away in this very moment.
      keepalive: true,
    });
    // Refused for good: sent again, it would only be refused again.
    if (!response.ok && response.status !== 400) return null;
    const sent = new Set(steps.map(nameOf));
    write(
      spaceKey,
      read(spaceKey).filter((step) => !sent.has(nameOf(step))),
    );
    if (!response.ok) return null;
    const { on }: StepsAnswer = await response.json();
    return on;
  } catch {
    // No signal. They wait.
    return null;
  } finally {
    isSending = false;
  }
}
