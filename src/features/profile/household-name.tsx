"use client";

import { useState } from "react";
import { PanelName, useKept } from "@/components/kit/panel-words";
import { SmallPanel } from "@/components/kit/small-panel";
import { saved } from "@/components/save-failed";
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
        title={
          <PanelName
            key={name}
            label="Household name"
            name={name}
            ownName={name}
            startsTyping
            kept={typed}
            onSave={async (next) =>
              // It always has a name: none typed leaves it as it was.
              !next.trim() || saved(() => renameSpace(spaceKey, next))
            }
          />
        }
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => setOpen(false)}
      >
        <p className="mt-1 px-1.5 pb-1 text-sm text-muted-foreground">
          Shown on your profile and your start page.
        </p>
      </SmallPanel>
    </>
  );
}
