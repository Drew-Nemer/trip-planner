"use client";

import { Send } from "lucide-react";
import { useState } from "react";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { SendOrCopy } from "@/components/send-or-copy";

/**
 * Hands the sitter what they need as plain words, through the phone's own
 * share sheet or the clipboard. The household's link gives full access to
 * every trip, so it is never part of what is sent.
 */
export function SendToSitter({ message }: { message: string }) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        aria-label="Send to sitter"
        className="strip-tool w-11 justify-center lg:px-0"
        onClick={() => setOpen(true)}
      >
        <Send className="size-5" aria-hidden />
      </button>
      <SmallPanel
        label="For the sitter"
        title={<h2 className={PANEL_TITLE}>For the sitter</h2>}
        fact={
          <p className="text-[15px] leading-5 font-semibold text-muted-foreground">
            Only these words, never your trips
          </p>
        }
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      >
        <pre className="as-typed my-3 max-h-[45dvh] overflow-y-auto rounded-2xl bg-white px-3.5 py-2.5 font-sans text-[15px] leading-6 whitespace-pre-wrap">
          {message}
        </pre>
        <SendOrCopy what="this" words={() => message} />
      </SmallPanel>
    </>
  );
}
