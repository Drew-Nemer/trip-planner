import { TitleBarLoading } from "@/features/navigation/title-bar-loading";
import { SceneAndPanel } from "@/features/pictures/scene-and-panel";

const LINES = ["w-3/5", "w-2/5", "w-1/2"];

/** The pets' page while it loads: the same places, still empty. */
export default function Loading() {
  return (
    <>
      <TitleBarLoading />
      <SceneAndPanel
        scene="countryside"
        stands={<div className="h-34 lg:h-dvh" />}
      >
        <div className="animate-pulse space-y-5 py-5">
          <div className="h-10 rounded-xl bg-line/70" />
          {LINES.map((width) => (
            <div key={width} className={`h-4 rounded bg-line ${width}`} />
          ))}
        </div>
      </SceneAndPanel>
    </>
  );
}
