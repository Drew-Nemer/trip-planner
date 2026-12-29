import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { AnchorSheet } from "@/components/anchor-sheet";
import { Field } from "@/components/field";
import { SavedAccounts } from "@/features/accounts/saved-accounts";
import { pushKeys } from "@/features/reminders/keys";
import { RemindersPanel } from "@/features/reminders/reminders-panel";
import { ShareLink } from "@/features/spaces/share-link";
import { SupportLinks } from "@/features/support/support-links";
import type { Space } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { renameSpace } from "./actions";

const LINE =
  "-mx-2 flex min-h-13 w-[calc(100%+1rem)] cursor-pointer items-center gap-3 rounded-xl px-2 text-left text-[15px] hover:bg-accent";

/** One line that says what a setting is now, and opens it. */
function Setting({
  id,
  title,
  value,
  children,
}: {
  id: string;
  title: string;
  value?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <AnchorSheet
        id={id}
        title={title}
        triggerClassName={LINE}
        trigger={
          <>
            <span className="shrink-0 font-bold">{title}</span>
            <span className="as-typed min-w-0 flex-1 truncate text-right text-muted-foreground">
              {value}
            </span>
            <ChevronRight
              className="size-4 shrink-0 text-muted-foreground"
              aria-hidden
            />
          </>
        }
      >
        {children}
      </AnchorSheet>
    </li>
  );
}

/**
 * What belongs to the household as a whole, a line for each: its name, the
 * link that opens it and the Google accounts it is saved to, reminders on this
 * phone, the trips that are over, and a word with whoever made this. Nothing
 * here needs signing in.
 */
export function SettingsSection({
  spaceKey,
  space,
  pastTrips,
  hasCopies,
}: {
  spaceKey: string;
  space: Space;
  pastTrips: ReactNode;
  /** Whether deleted trips can be found again here. */
  hasCopies: boolean;
}) {
  const reminderKeys = pushKeys();
  return (
    <ul
      id="settings"
      aria-label="Settings"
      className="scroll-mt-24 border-t border-border py-1.5"
    >
      <Setting id="household" title="Household name" value={space.name}>
        <ActionForm
          action={renameSpace.bind(null, spaceKey)}
          submitLabel="Save"
          className="space-y-4"
        >
          <Field label="Name">
            <input
              name="name"
              className="input"
              required
              maxLength={80}
              defaultValue={space.name}
              autoComplete="off"
            />
          </Field>
        </ActionForm>
      </Setting>

      <Setting id="sharing" title="Sharing and sign-in">
        <p className="text-[15px] text-muted-foreground">
          Anyone with the invite link can see and edit everything here. Share it
          only with the people coming along.
        </p>
        <div className="mt-3">
          <ShareLink spaceKey={spaceKey} />
        </div>
        {/* Reads nothing about who is signed in while the page is drawn. */}
        <Suspense fallback={null}>
          <SavedAccounts
            spaceKey={spaceKey}
            backTo={`${routes.profile(spaceKey)}#sharing`}
          />
        </Suspense>
      </Setting>

      {/* Off until someone turns them on, for the phone it is open on. */}
      {reminderKeys && (
        <Setting id="reminders" title="Reminders">
          <RemindersPanel
            spaceKey={spaceKey}
            publicKey={reminderKeys.publicKey}
          />
        </Setting>
      )}

      <Setting id="trips" title="Past trips">
        {pastTrips}
      </Setting>

      {hasCopies && (
        <li>
          <Link href={routes.copies(spaceKey)} className={LINE}>
            <span className="flex-1 font-bold">Deleted trips and copies</span>
            <ChevronRight
              className="size-4 text-muted-foreground"
              aria-hidden
            />
          </Link>
        </li>
      )}

      <Setting id="about" title="Feedback and privacy">
        <SupportLinks />
      </Setting>
    </ul>
  );
}
