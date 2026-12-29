/**
 * The map behind the route, drawn by MapLibre. It is a large piece of code,
 * so this file is only ever imported when somebody opens the map: see
 * `useBackground`. It draws and does nothing else. Fingers, the camera, the
 * pins and the route are ours, and work without it.
 */
import { setWorkerUrl, Map as WorldMap } from "maplibre-gl";
import { MAP_STYLE } from "./map-style";
import { type Camera, pointAt } from "./project";

setWorkerUrl(
  new URL(
    "maplibre-gl/dist/maplibre-gl-worker.mjs",
    import.meta.url,
  ).toString(),
);

export type Background = {
  /** Looks where the camera looks, in the same frame. */
  show: (camera: Camera) => void;
  remove: () => void;
};

const viewOf = (camera: Camera) => {
  const { lat, lon } = pointAt(camera);
  return { center: [lon, lat] as [number, number], zoom: camera.zoom };
};

/** Throws on a device that cannot draw it. */
export function drawBackground(
  holder: HTMLElement,
  camera: Camera,
  /** The first piece of the world is there. Without signal that is never. */
  onSeen: () => void,
): Background {
  const map = new WorldMap({
    container: holder,
    style: MAP_STYLE,
    ...viewOf(camera),
    interactive: false,
    // We show the credit ourselves, clear of the strip of time.
    attributionControl: false,
    fadeDuration: 200,
    pixelRatio: Math.min(2, window.devicePixelRatio || 1),
  });
  let isSeen = false;
  map.on("sourcedata", ({ tile }) => {
    if (isSeen || !tile) return;
    isSeen = true;
    onSeen();
  });
  // A piece that does not arrive leaves the paper there: nothing to report.
  map.on("error", () => {});
  return {
    show: (next) => {
      map.jumpTo(viewOf(next));
      map.redraw();
    },
    remove: () => map.remove(),
  };
}
