import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { CalendarShape } from "@/features/schedule/calendar-loading";

export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <CalendarShape days={1} />
    </>
  );
}
