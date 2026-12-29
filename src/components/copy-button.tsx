"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { toast } from "@/components/kit/toast";

/** Copies text to the clipboard. `text` may be built in the browser, e.g. from the page's address. */
export function CopyButton({
  text,
  label,
  onCopied,
  className = "btn btn-quiet",
}: {
  text: string | (() => string);
  label: string;
  onCopied?: () => void;
  className?: string;
}) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={className}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            typeof text === "function" ? text() : text,
          );
        } catch {
          // The browser can refuse, such as when copying is switched off.
          toast("This browser didn’t let the app copy it.");
          return;
        }
        setCopied(true);
        onCopied?.();
        setTimeout(() => setCopied(false), 2000);
      }}
    >
      {copied ? <Check className="size-4" /> : <Copy className="size-4" />}
      {copied ? "Copied" : label}
    </button>
  );
}
