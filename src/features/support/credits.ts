import "server-only";
import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Credit = { project: string; copyright: string; used: string };

/** Markdown's own signs, which the page doesn't draw. */
const plain = (cell: string) => cell.replaceAll("`", "").trim();

/**
 * The projects this app borrows from, read out of the notices file, so the
 * page and the file can't disagree. Read once, when the app is built.
 */
export function readCredits(
  notices = readFileSync(join(process.cwd(), "THIRD_PARTY_NOTICES.md"), "utf8"),
): { credits: Credit[]; license: string } {
  const rows = notices
    .split("\n")
    .filter((line) => line.startsWith("|"))
    // The table's heading and the line under it.
    .slice(2);
  const credits = rows.map((row) => {
    const [project, copyright, used] = row.split("|").slice(1).map(plain);
    return { project, copyright, used };
  });
  const license = notices.split("## MIT License")[1]?.trim() ?? "";
  return { credits, license };
}
