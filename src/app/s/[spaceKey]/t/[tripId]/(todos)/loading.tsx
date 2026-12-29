import { frost } from "@/components/kit/day/frost";
import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { TODO_COLUMN } from "@/features/todos/column";

export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <div className={TODO_COLUMN}>
        <div className={`${frost("open")} h-44 animate-pulse rounded-3xl`} />
      </div>
    </>
  );
}
