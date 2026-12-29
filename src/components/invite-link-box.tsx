"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { pageIn } from "@/lib/routes";

/**
 * A way back in for someone who has their invite link but not the page: an
 * app saved to the home screen has no address bar to paste a link into.
 */
export function InviteLinkBox({
  label,
  focus = false,
}: {
  /** What to paste: the words in the empty line. */
  label: string;
  /** For a line that was just asked for. */
  focus?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [unreadable, setUnreadable] = useState(false);

  return (
    <form
      className="text-left"
      onSubmit={(event) => {
        event.preventDefault();
        const page = pageIn(value);
        if (page) router.push(page);
        else setUnreadable(true);
      }}
    >
      <label htmlFor="invite-link" className="sr-only">
        {label}
      </label>
      <div className="flex items-center gap-2">
        <input
          id="invite-link"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setUnreadable(false);
          }}
          className="input flex-1"
          placeholder={label}
          // biome-ignore lint/a11y/noAutofocus: only where a tap has just asked for this line
          autoFocus={focus}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="url"
        />
        <button
          type="submit"
          aria-label="Open my trips"
          className="btn-icon btn-primary size-12"
        >
          <ArrowRight className="size-5" />
        </button>
      </div>
      {unreadable && (
        <p role="alert" className="mt-2 text-sm font-semibold text-clay">
          That doesn’t look like an invite link. Copy the whole link and paste
          it again.
        </p>
      )}
    </form>
  );
}
