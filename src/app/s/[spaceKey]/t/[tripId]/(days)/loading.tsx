import { TitleBarLoading } from "@/features/navigation/title-bar-loading";

export default function Loading() {
  return (
    <div className="flex-1 bg-linear-to-b from-[#f8d8c0] via-[#d9e7ee] to-[#bcd8e8]">
      <TitleBarLoading />
    </div>
  );
}
