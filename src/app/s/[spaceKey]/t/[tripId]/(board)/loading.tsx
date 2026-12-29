import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { PathShape } from "@/features/support/loading-shapes";

export default function Loading() {
  return (
    <div className="relative flex-1 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      <PathShape />
      <TitleBarLoading />
    </div>
  );
}
