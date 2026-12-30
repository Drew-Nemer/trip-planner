import { Globe, Phone } from "lucide-react";
import type { Activity } from "@/lib/database.types";
import { EditRow, Go } from "./parts";

/** "https://www.example.com/dining" is example.com, which fits on one line. */
const siteOf = (url: string) =>
  url.replace(/^https?:\/\/(www\.)?/i, "").split(/[/?#]/)[0];

/** An address a browser can open, and nothing else that was typed there. */
export const webPage = (url: string | null) =>
  url && /^https?:/i.test(url) ? url : null;

type Contact = {
  plan: Pick<Activity, "title" | "phone" | "url">;
  first?: boolean;
  onOpen: () => void;
};

/** The number, to call. The rest of the row changes it. */
export function PhoneRow({ plan, first, onOpen }: Contact) {
  if (!plan.phone) return null;
  return (
    <EditRow
      first={first}
      icon={Phone}
      title={plan.phone}
      aside={
        <Go href={`tel:${plan.phone}`} label={`Call ${plan.title}`}>
          Call
        </Go>
      }
      onOpen={onOpen}
    />
  );
}

/** The website, to open. The rest of the row changes it. */
export function WebRow({ plan, first, onOpen }: Contact) {
  if (!plan.url) return null;
  const page = webPage(plan.url);
  return (
    <EditRow
      first={first}
      icon={Globe}
      title={siteOf(plan.url)}
      aside={
        page && (
          <Go href={page} label={`Open the website of ${plan.title}`}>
            Open
          </Go>
        )
      }
      onOpen={onOpen}
    />
  );
}
