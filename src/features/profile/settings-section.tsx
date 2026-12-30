import Link from "next/link";
import { type ReactNode, Suspense } from "react";
import { AnchorPanel } from "@/components/anchor-panel";
import { SavedAccounts } from "@/features/accounts/saved-accounts";
import { HerePanel } from "@/features/here/here-panel";
import { pushKeys } from "@/features/reminders/keys";
import { RemindersPanel } from "@/features/reminders/reminders-panel";
import { ShareLink } from "@/features/spaces/share-link";
import { SupportLinks } from "@/features/support/support-links";
import { recordingHere } from "@/features/testers/recording";
import { TesterPanel } from "@/features/testers/tester-panel";
import type { Space } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { HouseholdName } from "./household-name";
import { SETTING_LINE, SettingLine } from "./setting-line";

/** One line that names a setting, and opens it. */
function Setting({
  id,
  title,
  value,
  children,
}: {
  id: string;
  title: string;
  /** What it is set to, where that is worth seeing without opening it. */
  value?: string;
  children: ReactNode;
}) {
  return (
    <li>
      <AnchorPanel
        id={id}
        title={title}
        triggerClassName={SETTING_LINE}
        trigger={<SettingLine title={title} value={value} />}
      >
        {children}
      </AnchorPanel>
    </li>
  );
}

/** Only for the few who test the app. Nobody else sees a line about it. */
async function TesterSetting({ spaceKey }: { spaceKey: string }) {
  const recording = await recordingHere(spaceKey).catch(() => null);
  if (!recording) return null;
  return (
    <Setting
      id="testing"
      title="Testing the app"
      value={recording.is_on ? "On" : "Off"}
    >
      <TesterPanel
        spaceKey={spaceKey}
        isOn={recording.is_on}
        kept={recording.kept}
      />
    </Setting>
  );
}

/**
 * What belongs to the household as a whole, a line for each: its name, the
 * link that opens it and the Google accounts it is saved to, reminders and
 * location on this phone, the trips that are over, and a word with whoever made
 * this. Nothing here needs signing in.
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
      <li>
        <HouseholdName spaceKey={spaceKey} name={space.name} />
      </li>

      <Setting id="sharing" title="Sharing and sign-in">
        <p className="mb-3 text-[15px] font-semibold text-muted-foreground">
          Whoever has the link sees everything here and can change it.
        </p>
        <ShareLink spaceKey={spaceKey} />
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

      {/* For the phone it is open on as well. */}
      <Setting id="location" title="Location">
        <HerePanel />
      </Setting>

      <Suspense fallback={null}>
        <TesterSetting spaceKey={spaceKey} />
      </Suspense>

      <Setting id="trips" title="Past trips">
        {pastTrips}
      </Setting>

      {hasCopies && (
        <li>
          <Link href={routes.copies(spaceKey)} className={SETTING_LINE}>
            <SettingLine title="Deleted trips and copies" />
          </Link>
        </li>
      )}

      <Setting id="about" title="Feedback and privacy">
        <SupportLinks />
      </Setting>
    </ul>
  );
}
