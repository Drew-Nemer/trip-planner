import { type Light, sceneFiles } from "./scene-files";
import type { Scene } from "./scenery";

/**
 * A scene that fills the box it is put in, behind whatever is on top. The
 * browser fetches only the one picture that fits the screen's shape. The sky
 * stays in place and the ground is what a short screen cuts off.
 *
 * It only decorates, so screen readers skip it. Text straight on the sky must
 * be ink, never the muted grey, which is too faint in the evening.
 */
export function SceneryPicture({
  scene,
  light = "day",
  ahead = false,
  className = "absolute inset-0 size-full",
  onLoad,
}: {
  scene: Scene;
  light?: Light;
  /** Not in view yet: fetched after what is. */
  ahead?: boolean;
  className?: string;
  /** The picture has arrived, for a page that fades it in. */
  onLoad?: () => void;
}) {
  const { phone, computer } = sceneFiles(scene, light);
  return (
    <picture>
      <source media="(min-aspect-ratio: 1/1)" srcSet={computer} />
      <img
        src={phone}
        alt=""
        aria-hidden
        draggable={false}
        fetchPriority={ahead ? "low" : "high"}
        onLoad={onLoad}
        className={`pointer-events-none object-cover object-top select-none ${className}`}
      />
    </picture>
  );
}
