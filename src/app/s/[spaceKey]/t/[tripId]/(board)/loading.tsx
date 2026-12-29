import { Suspense } from "react";
import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { PathShape } from "@/features/support/path-shape";

export default function Loading() {
  return (
    <div className="relative flex-1 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      {/* It reads the address, which is only known once a page is asked for. */}
      <Suspense fallback={null}>
        <PathShape />
      </Suspense>
      <TitleBarLoading />
    </div>
  );
}
