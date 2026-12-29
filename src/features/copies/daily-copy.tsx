import { after } from "next/server";
import { keepDailyCopy } from "./keep";

/** Has the day's copy kept once the page is on its way. Shows nothing. */
export async function DailyCopy({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  after(() => keepDailyCopy(spaceKey));
  return null;
}
