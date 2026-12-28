import { type ReactNode, Suspense } from "react";
import { AutoRefresh } from "@/components/auto-refresh";
import { OfflineCopy } from "@/components/offline-copy";

export default function SpaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {/* Reads the address, which is only known once a page is asked for. */}
      <Suspense fallback={null}>
        <OfflineCopy />
      </Suspense>
      {children}
      <AutoRefresh />
    </>
  );
}
