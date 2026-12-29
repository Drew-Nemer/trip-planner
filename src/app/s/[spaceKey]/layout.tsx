import { type ReactNode, Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { InstallLink } from "@/components/install-link";
import { OfflineCopy } from "@/components/offline-copy";
import { DailyCopy } from "@/features/copies/daily-copy";
import { Guide } from "@/features/guide/guide";
import { ReminderKeeper } from "@/features/reminders/reminder-keeper";
import { NewVersion } from "@/features/support/new-version";
import { TapAnswer } from "@/features/support/tap-answer";

export default function SpaceLayout({
  children,
  params,
}: {
  children: ReactNode;
  params: Promise<{ spaceKey: string }>;
}) {
  return (
    <>
      {/* Reads the address, which is only known once a page is asked for. */}
      <Suspense fallback={null}>
        <OfflineCopy />
        <InstallLink />
        <TapAnswer />
        <ReminderKeeper />
        <AutoRefresh />
        <DailyCopy params={params} />
      </Suspense>
      {children}
      <NewVersion />
      {/* The tour and Help. It reads the address too. */}
      <Suspense fallback={null}>
        <Guide />
      </Suspense>
    </>
  );
}
