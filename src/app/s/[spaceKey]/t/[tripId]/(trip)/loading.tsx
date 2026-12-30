import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { TripPageShape } from "@/features/support/loading-shapes";

export default function Loading() {
  return (
    <div data-wide className="space-y-5">
      <TitleBarLoading />
      <TripPageShape />
    </div>
  );
}
