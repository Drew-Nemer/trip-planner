"use client";

import Image from "next/image";
import { useState } from "react";
import { NamePlate } from "@/components/kit/day";
import { useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { saved } from "@/components/save-failed";
import { FIELD_BOX, SavedField } from "@/components/saved-field";
import { SHADOW, STANDS } from "@/features/pictures/scene-and-panel";
import house from "@/features/pictures/standing/house.webp";
import { cn } from "@/lib/utils";
import { setSitterNotes } from "./actions";

/**
 * The house in the scene. A tap opens what a sitter needs that is not about
 * one pet. It belongs to the household, so it is written once and sent with
 * every trip's list.
 */
export function HouseNotes({
  spaceKey,
  notes,
}: {
  spaceKey: string;
  notes: string | null;
}) {
  const [isOpen, setOpen] = useState(false);
  const typed = useKept(isOpen);
  return (
    <>
      <button
        type="button"
        className={cn(STANDS, "w-full")}
        aria-label={
          notes ? "Around the house: notes for a sitter" : "Add house notes"
        }
        onClick={() => setOpen(true)}
      >
        <span className={cn(SHADOW, "before:-bottom-1")}>
          <Image src={house} alt="" unoptimized className="relative" />
        </span>
        <NamePlate
          empty={!notes}
          className={cn("mt-1.5", !notes && "text-muted-foreground!")}
        >
          House notes
        </NamePlate>
      </button>
      <SmallPanel
        label="Around the house"
        title={<h2 className={PANEL_TITLE}>Around the house</h2>}
        fact={
          <p className="text-[15px] leading-5 font-semibold text-muted-foreground">
            For a sitter, on every trip
          </p>
        }
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
      >
        <SavedField
          label="What a sitter should know"
          value={notes}
          placeholder="The spare key is with Sam next door. Bins go out on Thursday."
          max={2000}
          startsTyping={!notes}
          kept={typed}
          className={cn(FIELD_BOX, "mt-3 max-h-[45dvh] min-h-32")}
          onSave={(words) => saved(() => setSitterNotes(spaceKey, words))}
        />
      </SmallPanel>
    </>
  );
}
