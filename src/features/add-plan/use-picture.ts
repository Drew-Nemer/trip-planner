import { useRef, useState } from "react";
import { wordsIn } from "@/features/confirmations/picture-text";

/**
 * Reads one picture at a time. What it says is handed over only if it is still
 * wanted by then: typing something else, or closing the panel, drops it.
 */
export function usePicture(onRead: (words: string | null) => void) {
  const wanted = useRef<Blob | null>(null);
  const [isReading, setIsReading] = useState(false);

  function drop() {
    wanted.current = null;
    setIsReading(false);
  }

  async function read(picture: Blob) {
    wanted.current = picture;
    setIsReading(true);
    const words = await wordsIn(picture);
    if (wanted.current !== picture) return;
    drop();
    onRead(words);
  }

  return { isReading, read, drop };
}
