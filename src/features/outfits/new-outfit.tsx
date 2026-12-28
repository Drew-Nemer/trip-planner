"use client";

import { type ComponentProps, useRef } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { AddButton } from "@/features/navigation/add-button";

type AddProps = Pick<
  ComponentProps<typeof PersonQuickAdd>,
  "people" | "defaultPersonId" | "onAdd"
>;

/** Names an outfit, then gets out of the way so its tile can be seen. */
function NameIt({ onAdd, ...props }: AddProps) {
  const box = useRef<HTMLDivElement>(null);
  return (
    <div ref={box} className="space-y-3">
      <PersonQuickAdd
        {...props}
        unowned="Anyone"
        onAdd={async (personId, name) => {
          await onAdd(personId, name);
          box.current?.closest("dialog")?.close();
        }}
        label="Name a new outfit"
        placeholder="Saturday dinner"
      />
      <p className="text-sm text-muted-foreground">
        It joins the others as an empty figure. Tap the figure to dress it.
      </p>
    </div>
  );
}

/** The one button on the Outfits page that adds: a name, and whose it is. */
export function NewOutfit(props: AddProps) {
  return (
    <span data-tour="outfits-add" className="inline-flex">
      <AddButton adds="Outfit" title="New outfit">
        <NameIt {...props} />
      </AddButton>
    </span>
  );
}
