import { Suspense } from "react";
import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { PathAsked } from "@/features/support/path-shape";

export default function Loading() {
  return (
    <div className="relative flex-1 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      {/* It reads the address, which is only known once a page is asked for. */}
      <Suspense fallback={null}>
        <PathAsked />
      </Suspense>
      <TitleBarLoading />
    </div>
  );
}
