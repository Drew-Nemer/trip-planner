import { TitleBarLoading } from "@/features/navigation/title-bar-loading";

export default function Loading() {
  return (
    <div data-wide className="space-y-5">
      <TitleBarLoading />
      <div className="animate-pulse space-y-3">
        <div className="h-20 rounded-2xl bg-line/70" />
        <div className="h-20 rounded-2xl bg-line/70" />
      </div>
    </div>
  );
}
