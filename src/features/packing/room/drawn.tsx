import { artFor } from "./thing-art";

/** A thing's picture as large as fits a tile, in its own shape. */
export function Drawn({ item }: { item: Parameters<typeof artFor>[0] }) {
  const { picture, w, h } = artFor(item);
  const by = Math.min(46 / w, 48 / h);
  return (
    <span className="grid" style={{ width: w * by, height: h * by }}>
      {picture}
    </span>
  );
}
