import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { BookingsShape } from "@/features/support/loading-shapes";

export default function Loading() {
  return (
    <div className="flex flex-1 flex-col bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      <TitleBarLoading />
      <BookingsShape />
    </div>
  );
}
