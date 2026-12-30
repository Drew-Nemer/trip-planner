import { readStored, store } from "@/features/navigation/storage";
import { type StepsAnswer, stepsAddress } from "./steps";

/**
 * What this phone was last told: whether its person is a tester who has it
 * on. The server decides. Signing out forgets it.
 */
type Told = StepsAnswer & { at: number };

/** Anyone may be made a tester, so a phone asks again now and then. */
const ASK_AGAIN_MS = 24 * 60 * 60 * 1000;

const keyOf = (spaceKey: string) => `tester:${spaceKey}`;
const TURNED = "tester-turned";

function readTold(spaceKey: string): Told | null {
  try {
    return JSON.parse(readStored("localStorage", keyOf(spaceKey)) ?? "null");
  } catch {
    return null;
  }
}

/** Keeps what the server says, and tells the recorder on this page. */
export function turn(spaceKey: string, on: boolean) {
  const told: Told = { on, at: Date.now() };
  store("localStorage", keyOf(spaceKey), JSON.stringify(told));
  window.dispatchEvent(new Event(TURNED));
}

export function followTurns(heard: () => void) {
  window.addEventListener(TURNED, heard);
  return () => window.removeEventListener(TURNED, heard);
}

export const isOn = (spaceKey: string) => readTold(spaceKey)?.on ?? false;

/** Asks the server, at most once a day. No answer changes nothing. */
export async function askOnceADay(spaceKey: string) {
  const told = readTold(spaceKey);
  if (told && Date.now() - told.at < ASK_AGAIN_MS) return;
  const response = await fetch(stepsAddress(spaceKey));
  if (!response.ok) return;
  const { on }: StepsAnswer = await response.json();
  turn(spaceKey, on);
}
