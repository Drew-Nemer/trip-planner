import { TitleBarLoading } from "@/features/navigation/title-bar-loading";

/** The map's own paper, which stays while the land appears on it. */
export default function Loading() {
  return (
    <div className="relative flex-1 bg-[#f3efe7]">
      <TitleBarLoading />
    </div>
  );
}
