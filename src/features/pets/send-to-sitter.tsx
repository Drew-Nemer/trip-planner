"use client";

import { Send } from "lucide-react";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { SendButton } from "@/components/kit/motion";
import { Sheet } from "@/components/sheet";

/**
 * Hands the sitter what they need as plain words, through the phone's own
 * share sheet or the clipboard. The household's link gives full access to
 * every trip, so it is never part of what is sent.
 */
export function SendToSitter({ message }: { message: string }) {
  // Known only in the browser: a phone can share, most computers cannot.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);

  return (
    <Sheet
      title="For the sitter"
      triggerLabel="Send to sitter"
      triggerClassName="strip-tool strip-add pl-2.5!"
      trigger={
        <>
          <Send className="size-4" aria-hidden />
          <span className="xl:hidden">Send</span>
          <span className="max-xl:hidden">Send to sitter</span>
        </>
      }
    >
      <p className="text-sm text-muted-foreground">
        Only these words are sent. Your invite link stays out of it, so the
        sitter cannot see or change your trips.
      </p>
      <pre className="as-typed mt-3 max-h-[45dvh] overflow-y-auto rounded-xl border border-border bg-card p-3.5 font-sans text-sm whitespace-pre-wrap">
        {message}
      </pre>
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <CopyButton text={message} label="Copy" />
        {canShare && (
          <SendButton
            onSend={() =>
              // Closing the share sheet without sending is not a failure, but
              // it is not "Sent" either.
              navigator.share({ text: message }).then(
                () => true,
                () => false,
              )
            }
          />
        )}
      </div>
    </Sheet>
  );
}
