"use client";

import { Plus } from "lucide-react";
import { type ComponentProps, useRef } from "react";
import { PersonQuickAdd } from "@/components/person-quick-add";
import { Sheet } from "@/components/sheet";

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
    <Sheet
      title="New outfit"
      triggerLabel="New outfit"
      triggerClassName="btn btn-primary shrink-0 px-3 sm:px-5"
      trigger={
        <>
          <Plus className="size-5" aria-hidden />
          <span className="max-sm:sr-only">New outfit</span>
        </>
      }
    >
      <NameIt {...props} />
    </Sheet>
  );
}
