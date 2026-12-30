import { type ReactNode, Suspense } from "react";
import { InstallLink } from "@/components/install-link";
import { OfflineCopy } from "@/components/offline-copy";
import { DailyCopy } from "@/features/copies/daily-copy";
import { Guide } from "@/features/guide/guide";
import { REMINDERS } from "@/features/guide/guides";
import { InStep } from "@/features/offline/in-step";
import { pushKeys } from "@/features/reminders/keys";
import { ReminderKeeper } from "@/features/reminders/reminder-keeper";
import { NewVersion } from "@/features/support/new-version";
import { TapAnswer } from "@/features/support/tap-answer";
import { TestUse } from "@/features/testers/test-use";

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
        <TestUse />
        <DailyCopy params={params} />
      </Suspense>
      <Suspense fallback={null}>
        <InStep params={params} />
      </Suspense>
      {children}
      <NewVersion />
      {/* The tour and Help. It reads the address too. */}
      <Suspense fallback={null}>
        <Guide without={pushKeys() ? [] : [REMINDERS]} />
      </Suspense>
    </>
  );
}
