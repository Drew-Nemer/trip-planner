"use client";

import { ChevronRight, MessageCircle } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { CopyButton } from "@/components/copy-button";
import { SendButton } from "@/components/kit/motion";
import { toast } from "@/components/kit/toast-store";
import { Sheet } from "@/components/sheet";
import { useKeptLine } from "@/components/use-kept";
import { feedbackText } from "./feedback";

const ROW =
  "flex min-h-12 w-full cursor-pointer items-center gap-3 border-b border-border text-left font-medium";

/** The end of the settings: say what is wrong, and who made this. */
export function SupportLinks() {
  return (
    <div className="mt-2">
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
  const [words, setWords] = useKeptLine("feedback");
  // Copied words are safe, so the panel closes on them without a word. Any
  // others count as not sent yet, also the ones this phone had kept.
  const [copied, setCopied] = useState("");
  // Known only in the browser: a phone can share, most computers cannot.
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.share === "function"), []);
  const text = feedbackText(words, process.env.NEXT_PUBLIC_APP_VERSION ?? "");

  return (
    <form onSubmit={(event) => event.preventDefault()}>
      <label className="block">
        <span className="field-label">What went wrong, and on which page?</span>
        <textarea
          key={copied}
          data-before={copied}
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
          <CopyButton
            text={text}
            label="Copy"
            onCopied={() => setCopied(words)}
          />
          {canShare && (
            <SendButton
              onSend={() =>
                navigator.share({ text }).then(
                  () => {
                    setWords("");
                    setCopied("");
                    toast("Sent");
                    return true;
                  },
                  () => false,
                )
              }
            />
          )}
        </div>
      )}
    </form>
  );
}
