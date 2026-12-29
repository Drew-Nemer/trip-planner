"use client";

import { ClipboardPaste } from "lucide-react";
import { useRef, useState } from "react";
import { type Copied, fromText, pictureIn, readCopied } from "./copied";
import type { OwnPhoto } from "./photo-buttons";

/**
 * A field for a picture found somewhere else. Paste the picture itself or a
 * link to it and it is added, with nothing more to press. "Paste" does it in
 * one tap where the browser lets a page read what was copied.
 */
export function PastePhoto({ own }: { own: OwnPhoto }) {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState("");
  const [nothing, setNothing] = useState(false);

  const take = (copied: Copied) => {
    setNothing(copied === null);
    if (!copied) return;
    setText("");
    if ("picture" in copied) own.add(copied.picture);
    else own.addFrom(copied.link);
  };
  const problem = nothing
    ? "That isn’t a picture or a link to one."
    : own.problem;

  return (
    <form
      className="grid gap-1.5"
      onSubmit={async (event) => {
        event.preventDefault();
        if (text.trim()) return take(await fromText(text));
        try {
          take(await readCopied());
        } catch {
          // Not allowed or not offered: the field is there to paste into.
          field.current?.focus();
        }
      }}
    >
      <div className="relative">
        <input
          ref={field}
          type="text"
          inputMode="url"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          aria-label="Picture or link to a picture"
          placeholder="Paste a picture or its link"
          className="input as-typed pr-24"
          value={text}
          disabled={own.busy}
          onChange={(event) => {
            setText(event.target.value);
            setNothing(false);
          }}
          onPaste={async (event) => {
            const picture = pictureIn(event.clipboardData.files);
            const words = event.clipboardData.getData("text");
            if (picture || !text) event.preventDefault();
            if (picture) return take({ picture });
            if (text) return;
            setText(words);
            const copied = await fromText(words);
            if (copied) take(copied);
          }}
        />
        <button
          type="submit"
          className="press absolute inset-y-1 right-1 flex min-w-11 cursor-pointer items-center gap-1.5 rounded-md px-3 text-sm font-semibold hover:bg-secondary disabled:opacity-60"
          disabled={own.busy}
        >
          <ClipboardPaste className="size-4" aria-hidden />
          {own.busy ? "Adding…" : text.trim() ? "Add" : "Paste"}
        </button>
      </div>
      {problem && !own.busy && (
        <p role="alert" className="as-typed text-sm text-clay">
          {problem}
        </p>
      )}
    </form>
  );
}
