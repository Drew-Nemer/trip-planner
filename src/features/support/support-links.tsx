"use client";

import { ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { SendButton } from "@/components/kit/motion";
import { Sheet } from "@/components/sheet";
import { routes } from "@/lib/routes";
import { feedbackText } from "./feedback";

const ROW =
  "flex min-h-12 w-full cursor-pointer items-center gap-3 border-b border-border text-left font-medium";

/** The end of the settings: get a trip back, say what is wrong, who made this. */
export function SupportLinks({ spaceKey }: { spaceKey: string }) {
  return (
    <div className="mt-2">
      <Link href={routes.copies(spaceKey)} className={ROW}>
        <span className="flex-1">Deleted trips and copies</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
      <Sheet
        title="Send feedback"
        triggerClassName={ROW}
        trigger={
          <>
            <span className="flex-1">Send feedback</span>
            <MessageCircle
              className="size-4 text-muted-foreground"
              aria-hidden
            />
          </>
        }
      >
        <Feedback />
      </Sheet>
      <Link href="/about" className={ROW}>
        <span className="flex-1">About and credits</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
      <Link href="/privacy" className={ROW}>
        <span className="flex-1">Privacy</span>
        <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
      </Link>
    </div>
  );
}

function Feedback() {
  const [words, setWords] = useState("");
  // Known only in the browser: a phone can share, most computers cannot.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  const text = feedbackText(words, process.env.NEXT_PUBLIC_APP_VERSION ?? "");

  return (
    <>
      <label className="block">
        <span className="field-label">What went wrong, and on which page?</span>
        <textarea
          className="input min-h-28 py-3"
          value={words}
          onChange={(event) => setWords(event.target.value)}
          maxLength={2000}
        />
      </label>
      <p className="mt-2 text-sm text-muted-foreground">
        Send it as a message to whoever set this up for you. Your private link
        is not in it.
      </p>
      {words.trim() !== "" && (
        <div className="mt-4 flex flex-wrap justify-end gap-2">
          <CopyButton text={text} label="Copy" />
          {canShare && (
            <SendButton
              onSend={() =>
                navigator.share({ text }).then(
                  () => true,
                  () => false,
                )
              }
            />
          )}
        </div>
      )}
    </>
  );
}
