import { AutoRefresh } from "@/components/auto-refresh";
import { readStamp } from "./read-stamp";

/**
 * Keeps the page in step with the other phone. It is read together with the
 * page, so the stamp says what the page on screen was made of.
 */
export async function InStep({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  const stamp = await readStamp(spaceKey).catch(() => null);
  return <AutoRefresh spaceKey={spaceKey} stamp={stamp} />;
}
