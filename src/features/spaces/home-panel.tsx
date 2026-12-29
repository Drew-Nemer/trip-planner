"use client";

import { type ReactNode, useState } from "react";
import { useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { saved } from "@/components/save-failed";
import { FIELD_BOX, SavedField } from "@/components/saved-field";
import { cn } from "@/lib/utils";
import { saveHome } from "./actions";

/** Where the household's trips start from, for the first drive of each. */
export function HomePanel({
  spaceKey,
  home,
  isNotFound,
  trigger,
  triggerClassName,
}: {
  spaceKey: string;
  home: string | null;
  /** The map was asked and had nothing for it. */
  isNotFound: boolean;
  trigger: ReactNode;
  triggerClassName: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const typed = useKept(isOpen);
  return (
    <>
      <button
        type="button"
        id="home"
        className={triggerClassName}
        aria-label={home ? `Home: ${home}` : "Add where you leave from"}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <SmallPanel
        label="Where you leave from"
        title={<h2 className={PANEL_TITLE}>Where you leave from</h2>}
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
      >
        <SavedField
          label="Town or address"
          value={home}
          placeholder="A town is enough: Burlington, VT"
          max={200}
          oneLine
          startsTyping={!home}
          kept={typed}
          className={cn(FIELD_BOX, "mt-3")}
          onSave={(words) => saved(() => saveHome(spaceKey, words))}
        />
        {isNotFound && (
          <p className="mt-2 px-1.5 text-sm text-clay">
            The map didn’t find this one. Try the town and state.
          </p>
        )}
        <p className="mt-2.5 px-1.5 pb-1 text-sm text-muted-foreground">
          For the travel time of a trip’s first drive. It is looked up on
          OpenStreetMap’s free map, and anyone with your private link can see
          it.
        </p>
      </SmallPanel>
    </>
  );
}
