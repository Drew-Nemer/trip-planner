import { MOST_BYTES } from "./bytes";

/** Longest side in pixels and quality, tried until the photo is small enough. */
const TRIES = [
  [1200, 0.82],
  [1200, 0.68],
  [1200, 0.52],
  [900, 0.55],
  [700, 0.5],
] as const;

/**
 * A phone's photo made small enough to keep, on the phone itself, so little
 * is sent. Drawing it afresh also leaves behind what a camera writes into
 * its files, such as where the photo was taken. Null when the browser can't
 * open the file.
 */
export async function shrink(file: Blob): Promise<Blob | null> {
  const address = URL.createObjectURL(file);
  try {
    const photo = new Image();
    photo.src = address;
    await photo.decode();
    const longest = Math.max(photo.naturalWidth, photo.naturalHeight);
    if (longest === 0) return null;
    for (const [side, quality] of TRIES) {
      const scale = Math.min(1, side / longest);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(photo.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(photo.naturalHeight * scale));
      const pen = canvas.getContext("2d");
      if (!pen) return null;
      // A see-through picture would otherwise turn black.
      pen.fillStyle = "#fff";
      pen.fillRect(0, 0, canvas.width, canvas.height);
      pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
      const small = await new Promise<Blob | null>((done) =>
        canvas.toBlob(done, "image/jpeg", quality),
      );
      if (small && small.size <= MOST_BYTES) return small;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(address);
  }
}
