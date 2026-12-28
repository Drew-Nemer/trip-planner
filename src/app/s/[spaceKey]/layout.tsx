import type { ReactNode } from "react";
import { AutoRefresh } from "@/components/auto-refresh";

export default function SpaceLayout({ children }: { children: ReactNode }) {
  return (
    <>
      {children}
      <AutoRefresh />
    </>
  );
}
