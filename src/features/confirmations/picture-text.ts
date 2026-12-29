/**
 * Reads the words off a screenshot or a photo of a confirmation, on the phone
 * itself: the picture is sent to nobody and kept nowhere.
 *
 * The reader is about 5 MB, so it is only fetched once a picture is chosen.
 * It comes from the app's own address, not from its makers'.
 */
import { asInMail } from "./screen-text";

/** Enough for small print, and no more than an iPhone lets a page draw. */
const WIDEST = 1500;
const MOST_PIXELS = 12_000_000;

/** The picture drawn afresh, so any kind the phone opens can be read. */
async function drawn(picture: Blob): Promise<HTMLCanvasElement> {
  const address = URL.createObjectURL(picture);
  try {
    const photo = new Image();
    photo.src = address;
    await photo.decode();
    const { naturalWidth: width, naturalHeight: height } = photo;
    const scale = Math.min(
      1,
      WIDEST / Math.min(width, height),
      Math.sqrt(MOST_PIXELS / (width * height)),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const pen = canvas.getContext("2d");
    if (!pen) throw new Error("no canvas");
    pen.fillStyle = "#fff";
    pen.fillRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(photo, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    URL.revokeObjectURL(address);
  }
}

async function reader() {
  const { createWorker, OEM } = await import("tesseract.js");
  const letters = new URL(
    "@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz",
    import.meta.url,
  );
  // Left to itself it waits forever for a file that didn't come.
  return new Promise<Awaited<ReturnType<typeof createWorker>>>(
    (resolve, reject) => {
      createWorker("eng", OEM.LSTM_ONLY, {
        workerPath: new URL("tesseract.js/dist/worker.min.js", import.meta.url)
          .href,
        corePath: new URL(
          "tesseract.js-core/tesseract-core-simd-lstm.wasm.js",
          import.meta.url,
        ).href,
        // It adds "/eng.traineddata.gz", which means nothing after a "#".
        langPath: `${letters.href}#`,
        cacheMethod: "none",
        workerBlobURL: false,
        errorHandler: reject,
      }).then(resolve, reject);
    },
  );
}

/** What it says, or null when it can't be opened or read here. */
export async function wordsIn(picture: Blob): Promise<string | null> {
  try {
    const [canvas, worker] = await Promise.all([drawn(picture), reader()]);
    try {
      const { data } = await worker.recognize(canvas);
      return asInMail(data.text);
    } finally {
      await worker.terminate();
    }
  } catch {
    return null;
  }
}
