import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { TodosShape } from "@/features/support/loading-shapes";

export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <TodosShape />
    </>
  );
}
