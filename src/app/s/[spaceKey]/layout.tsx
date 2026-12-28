import { type ReactNode, Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { OfflineCopy } from "@/components/offline-copy";
import { Guide } from "@/features/guide/guide";

export default function SpaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Reads the address, which is only known once a page is asked for. */}
      <Suspense fallback={null}>
        <OfflineCopy />
      </Suspense>
      {children}
      <AutoRefresh />
      {/* The tour and Help. It reads the address too. */}
      <Suspense fallback={null}>
        <Guide />
      </Suspense>
    </>
  );
}
