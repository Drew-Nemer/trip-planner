import { useNow } from "@/components/use-now";

/**
 * Whether there is still time to pack something more: until the first day is
 * over, because the last things go in on the morning they leave.
 */
export function useCanPack(starts: string): boolean {
  const now = useNow();
  return now !== null && now.today <= starts;
}

/** Whether the trip's first day has come, by the clock of this device. */
export function useBegun(starts: string): boolean {
  const now = useNow();
  return now !== null && now.today >= starts;
}
