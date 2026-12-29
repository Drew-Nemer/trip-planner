import { APP_NAME } from "@/lib/app";

/**
 * The words that are sent. The private link opens the whole household, so it
 * never goes along; the version is enough to know which app was meant.
 */
export function feedbackText(words: string, version: string): string {
  return `${words.trim()}\n\n${APP_NAME}, version ${version.slice(0, 7) || "unknown"}`;
}
