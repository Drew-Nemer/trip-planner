import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { CalendarLoading } from "@/features/schedule/calendar-loading";

export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <CalendarLoading />
    </>
  );
}
