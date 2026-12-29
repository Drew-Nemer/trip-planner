import { ScenePage } from "@/features/first-look/scene-page";
import { OutlineMark } from "@/features/support/underway";

/** The scenery the question will stand in. */
export default function Loading() {
  return (
    <ScenePage scene="countryside">
      <OutlineMark />
    </ScenePage>
  );
}
