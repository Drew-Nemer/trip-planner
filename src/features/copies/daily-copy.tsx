import { io } from "next/cache";
import { after } from "next/server";
import { isCopyDue, keepDailyCopy } from "./keep";

/** Has the day's copy kept once the page is on its way. Shows nothing. */
export async function DailyCopy({
  params,
}: {
  params: Promise<{ spaceKey: string }>;
}) {
  const { spaceKey } = await params;
  await io();
  // Only when there is something to do: a page that used `after` and is left
  // before it is complete makes Next log errors about the rest of it.
  if (isCopyDue(spaceKey)) after(() => keepDailyCopy(spaceKey));
  return null;
}
