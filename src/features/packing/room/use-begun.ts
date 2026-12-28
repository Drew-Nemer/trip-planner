import { useNow } from "@/components/use-now";

/** Whether the trip's first day has come, by the clock of this device. */
export function useBegun(starts: string): boolean {
  const now = useNow();
  return now !== null && now.today >= starts;
}
