"use client";

import { ArrowRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { routes, spaceKeyIn } from "@/lib/routes";

/**
 * A way back in for someone who has their invite link but not the page: an
 * app saved to the home screen has no address bar to paste a link into.
 */
export function InviteLinkBox({
  plain = false,
}: {
  /** Only the box, for a page that already says what it is for. */
  plain?: boolean;
}) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [unreadable, setUnreadable] = useState(false);

  return (
    <form
      className={plain ? "text-left" : "card p-5"}
      onSubmit={(event) => {
        event.preventDefault();
        const spaceKey = spaceKeyIn(value);
        if (spaceKey) router.push(routes.space(spaceKey));
        else setUnreadable(true);
      }}
    >
      <label
        htmlFor="invite-link"
        className={plain ? "sr-only" : "font-display text-xl"}
      >
        {plain ? "Paste a newer link" : "Already have an invite link?"}
      </label>
      {!plain && (
        <p className="mt-1 mb-4 text-sm text-muted-foreground">
          Paste it here to open your trips.
        </p>
      )}
      <div className="flex items-center gap-2">
        <input
          id="invite-link"
          value={value}
          onChange={(event) => {
            setValue(event.target.value);
            setUnreadable(false);
          }}
          className="input flex-1"
          placeholder={plain ? "Paste a newer link" : "Paste your link"}
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          inputMode="url"
        />
        <button
          type="submit"
          aria-label="Open my trips"
          className="grid size-11 shrink-0 cursor-pointer place-items-center rounded-full bg-pine text-white hover:bg-pine-deep"
        >
          <ArrowRight className="size-5" />
        </button>
      </div>
      {unreadable && (
        <p role="alert" className="mt-2 text-sm text-clay">
          That doesn’t look like an invite link. Copy the whole link and paste
          it again.
        </p>
      )}
    </form>
  );
}
