"use client";

import { useState } from "react";
import { PanelName, useKept } from "@/components/kit/panel-words";
import { SmallPanel } from "@/components/kit/small-panel";
import { PieceEditor, usePiece } from "../croquis/piece-editor";
import type { Restyled } from "../croquis/restyle";
import type { Slot } from "../garments";

/** "Change" beside the name of a piece, and the panel it opens. */
export function ChangePiece({
  piece,
  className,
  onChange,
}: {
  piece: { name: string; slot: Slot; look?: unknown };
  className: string;
  onChange: (piece: Restyled) => void;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={className}
        aria-label={`Change ${piece.name}`}
        onClick={() => setOpen(true)}
      >
        Change
      </button>
      {isOpen && (
        <PiecePanel
          piece={piece}
          onChange={onChange}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

/** What the piece is called, with a pencil, and how it looks. */
function PiecePanel({
  piece,
  onChange,
  onClose,
}: {
  piece: { name: string; slot: Slot; look?: unknown };
  onChange: (piece: Restyled) => void;
  onClose: () => void;
}) {
  const typed = useKept(true);
  const { look, ...now } = usePiece({
    name: piece.name,
    slot: piece.slot,
    changes: piece.look,
    onChange,
  });
  return (
    <SmallPanel
      label={`Change ${now.name}`}
      isOpen
      mayClose={typed.keep}
      onClose={onClose}
      title={
        <PanelName
          label="Name of the piece"
          name={now.name}
          ownName={now.name}
          max={120}
          kept={typed}
          onSave={async (name) => {
            now.call(name);
            // An emptied field gets the name back.
            return { now: name.trim() || now.name };
          }}
        />
      }
    >
      {look && (
        <div className="mt-3">
          <PieceEditor look={look} {...now} />
        </div>
      )}
    </SmallPanel>
  );
}
