import "server-only";
import { createHash } from "node:crypto";
import { getSpace } from "@/features/spaces/queries";
import { db, unwrap } from "@/lib/db";
import { stampedPart } from "./stamp";

/**
 * Says what the household looks like now in a few letters, so a phone can
 * tell whether it is up to date without fetching a page. A new release
 * counts as a change, because the pages it makes differ.
 */
export async function readStamp(spaceKey: string): Promise<string> {
  await getSpace(spaceKey);
  const household = unwrap(await db(spaceKey).rpc("export_space"));
  return createHash("sha256")
    .update(process.env.NEXT_PUBLIC_APP_VERSION ?? "")
    .update(stampedPart(household))
    .digest("base64url")
    .slice(0, 16);
}
