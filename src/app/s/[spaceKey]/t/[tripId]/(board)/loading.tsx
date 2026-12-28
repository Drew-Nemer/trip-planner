import { TitleBarLoading } from "@/features/navigation/title-bar-loading";

export default function Loading() {
  return (
    <div className="flex-1 bg-linear-to-b from-[#cfe0ea] to-[#eef3f7]">
      <div className="px-5 pt-[calc(0.625rem+var(--safe-top))]">
        <TitleBarLoading />
      </div>
    </div>
  );
}
