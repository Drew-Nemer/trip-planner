import { frost } from "@/components/kit/day/frost";
import { SceneLoading } from "@/features/first-look/scene-loading";

export default function Loading() {
  return (
    <SceneLoading>
      <div className={`${frost("button")} min-h-14 rounded-[1.25rem]`} />
    </SceneLoading>
  );
}
