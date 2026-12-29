"use client";

import { useState } from "react";
import { useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { saved } from "@/components/save-failed";
import { FIELD_BOX, SavedField } from "@/components/saved-field";
import { cn } from "@/lib/utils";
import { renameSpace } from "./actions";
import { SETTING_LINE, SettingLine } from "./setting-line";

/** The household's name, on a line that opens it to be typed over. */
export function HouseholdName({
  spaceKey,
  name,
}: {
  spaceKey: string;
  name: string;
}) {
  const [isOpen, setOpen] = useState(false);
  const typed = useKept(isOpen);
  return (
    <>
      <button
        type="button"
        id="household"
        className={SETTING_LINE}
        onClick={() => setOpen(true)}
      >
        <SettingLine title="Household name" value={name} />
      </button>
      <SmallPanel
        label="Household name"
        title={<h2 className={PANEL_TITLE}>Household name</h2>}
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
      >
        <SavedField
          label="Household name"
          value={name}
          placeholder={name}
          max={80}
          oneLine
          isOnly
          startsTyping
          kept={typed}
          className={cn(FIELD_BOX, "mt-3")}
          onSave={async (next) =>
            // It always has a name: none typed leaves it as it was.
            !next.trim() || saved(() => renameSpace(spaceKey, next))
          }
        />
        <p className="mt-2.5 px-1.5 pb-1 text-sm text-muted-foreground">
          Shown at the top of your profile.
        </p>
      </SmallPanel>
    </>
  );
}
