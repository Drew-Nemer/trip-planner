import type { ReactNode } from "react";
import { type NotePiece, notePieces } from "./note-pieces";
import { Opens } from "./parts";

/**
 * A note as it was typed. A tap on it changes it, and one on a web address or
 * a phone number in it opens that. A link can't stand inside a button, so the
 * button lies under the words.
 */
export function NoteText({
  text,
  className,
  icon,
  onOpen,
}: {
  text: string;
  className: string;
  /** Before the words. With it, an arrow stands after them. */
  icon?: ReactNode;
  onOpen: () => void;
}) {
  return (
    <div className="relative">
      <button
        type="button"
        aria-label="Change the note"
        className="absolute inset-0 cursor-pointer rounded-lg"
        onClick={onOpen}
      />
      <div className={`pointer-events-none relative ${className}`}>
        {icon}
        <p className="as-typed min-w-0 flex-1 break-words whitespace-pre-line">
          {notePieces(text).map((piece) => (
            <Piece key={piece.at} piece={piece} />
          ))}
        </p>
        {icon && <Opens />}
      </div>
    </div>
  );
}

function Piece({ piece: { text, href } }: { piece: NotePiece }) {
  if (!href) return text;
  const isWeb = !href.startsWith("tel:");
  return (
    <a
      href={href}
      {...(isWeb && { target: "_blank", rel: "noreferrer" })}
      // A line of text is low for a finger, so it reaches above and below.
      className={`pointer-events-auto relative font-bold text-[#302c7c] underline underline-offset-2 ${isWeb ? "" : "whitespace-nowrap"} after:absolute after:-inset-x-1 after:-inset-y-2 after:content-['']`}
    >
      {text}
    </a>
  );
}
