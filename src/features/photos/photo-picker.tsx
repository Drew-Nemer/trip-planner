"use client";

import type { Ref } from "react";
import type { OwnPhoto } from "./use-photo";

/** Nothing to see: the phone's own photo picker, opened with `click()`. */
export function PhotoPicker({
  ref,
  own,
}: {
  ref: Ref<HTMLInputElement>;
  own: Pick<OwnPhoto, "add">;
}) {
  return (
    <input
      ref={ref}
      type="file"
      accept="image/*"
      aria-label="Photo"
      tabIndex={-1}
      className="sr-only"
      onChange={(event) => {
        const file = event.target.files?.[0];
        // So choosing the same photo again counts as choosing.
        event.target.value = "";
        if (file) own.add(file);
      }}
    />
  );
}
