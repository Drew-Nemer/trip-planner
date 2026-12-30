"use client";

import { Download, FolderOpen, Undo2 } from "lucide-react";
import {
  type ReactNode,
  useEffect,
  useRef,
  useState,
  useTransition,
} from "react";
import { toast } from "@/components/kit/toast";
import { saved } from "@/components/save-failed";
import { savedTime } from "@/features/support/saved-copy";
import type { ActionResult } from "@/lib/forms";
import { routes } from "@/lib/routes";
import { openCopyFile, openKeptCopy } from "./actions";
import { bringBack } from "./undo-delete";

/** What the server takes, and more than a household of any size needs. */
const LARGEST_FILE = 4_000_000;

const shortDay = (at: Date) =>
  at.toLocaleDateString("en-US", { month: "short", day: "numeric" });

/** Runs an action that ends on another page, and says it when it doesn't. */
async function go(action: () => Promise<ActionResult>) {
  await saved(async () => {
    const result = await action();
    if (!result.ok) toast(result.error, { tone: "problem" });
  });
}

/** A moment in the phone's own time, so it is known only once it is there. */
export function When({ at }: { at: string }) {
  const [text, setText] = useState("");
  useEffect(() => {
    const date = new Date(at);
    const today = date.toDateString() === new Date().toDateString();
    setText(`${today ? "Today, " : ""}${savedTime(date)}`);
  }, [at]);
  return <time dateTime={at}>{text || "\u00a0"}</time>;
}

/** "Jan 27": the last day something is kept. */
export function Until({ at }: { at: string }) {
  const [text, setText] = useState("");
  useEffect(() => setText(shortDay(new Date(at))), [at]);
  return <time dateTime={at}>{text}</time>;
}

export function BringBackButton({
  spaceKey,
  trip,
}: {
  spaceKey: string;
  trip: { id: string; name: string };
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-primary shrink-0"
      aria-label={`Bring back ${trip.name}`}
      disabled={pending}
      onClick={() => startTransition(() => bringBack(spaceKey, trip.id))}
    >
      <Undo2 className="size-4" aria-hidden />
      {pending ? "Bringing back…" : "Bring back"}
    </button>
  );
}

export function OpenCopyButton({
  spaceKey,
  copy,
}: {
  spaceKey: string;
  copy: { id: string; taken_at: string };
}) {
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      className="btn btn-quiet shrink-0"
      disabled={pending}
      onClick={() =>
        startTransition(() =>
          go(() =>
            openKeptCopy(spaceKey, copy.id, shortDay(new Date(copy.taken_at))),
          ),
        )
      }
    >
      {pending ? "Opening…" : "Open"}
    </button>
  );
}

const ROW =
  "flex min-h-13 w-full cursor-pointer items-center gap-3 px-3 text-left font-semibold disabled:opacity-60";

/** One file with everything: into the phone's share sheet, or downloaded. */
export function DownloadCopy({ spaceKey }: { spaceKey: string }) {
  const [pending, startTransition] = useTransition();
  const download = async () => {
    const reply = await fetch(routes.copyFile(spaceKey), { cache: "no-store" });
    if (!reply.ok) throw new Error(`No copy: ${reply.status}`);
    const name = `trips ${shortDay(new Date())}.json`;
    const file = new File([await reply.blob()], name, {
      type: "application/json",
    });
    // A phone has no downloads folder to speak of; its share sheet does.
    const touch = window.matchMedia("(pointer: coarse)").matches;
    if (touch && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        return;
      } catch (fault) {
        // Closed without sending is an answer. Anything else: download it.
        if (fault instanceof DOMException && fault.name === "AbortError") {
          return;
        }
      }
    }
    const link = document.createElement("a");
    link.href = URL.createObjectURL(file);
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
  };
  return (
    <button
      type="button"
      className={ROW}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          try {
            await download();
          } catch {
            toast("That didn’t download. Try again.", { tone: "problem" });
          }
        })
      }
    >
      <Download className="size-4.5 shrink-0" aria-hidden />
      {pending ? "Getting it ready…" : "Download a copy"}
    </button>
  );
}

/** Opens a downloaded copy as a household of its own. */
export function OpenCopyFile({ children }: { children?: ReactNode }) {
  const [pending, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);
  const read = (file: File) =>
    startTransition(async () => {
      if (file.size > LARGEST_FILE) {
        toast("That file isn’t a copy of your trips.", { tone: "problem" });
        return;
      }
      const text = await file.text();
      const day = shortDay(new Date(file.lastModified));
      await go(() => openCopyFile(text, day));
    });
  return (
    <>
      <button
        type="button"
        className={ROW}
        disabled={pending}
        onClick={() => input.current?.click()}
      >
        <FolderOpen className="size-4.5 shrink-0" aria-hidden />
        {pending ? "Opening…" : "Open a downloaded copy"}
        {children}
      </button>
      <input
        ref={input}
        type="file"
        accept="application/json,.json"
        aria-label="A downloaded copy"
        className="hidden"
        onChange={(event) => {
          const [file] = event.target.files ?? [];
          // Emptied, so the same file can be picked again.
          event.target.value = "";
          if (file) read(file);
        }}
      />
    </>
  );
}
