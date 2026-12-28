import { TitleBarLoading } from "@/features/navigation/title-bar-loading";

export default function Loading() {
  return (
    <div className="flex-1 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      <TitleBarLoading />
    </div>
  );
}
