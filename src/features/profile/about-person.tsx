"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { SlidingSegments } from "@/components/kit/motion";
import { useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { FieldRow } from "@/components/saved-field";
import { setMe } from "@/features/accounts/actions";
import { removePerson } from "@/features/spaces/actions";
import type { Person, PersonSex } from "@/lib/database.types";
import { cn } from "@/lib/utils";
import { changePerson } from "./actions";
import {
  detailFacts,
  EARLIEST_BIRTH_YEAR,
  readBirthYear,
  SEX_CHOICES,
} from "./details";
import { SETTING_LINE, SettingLine } from "./setting-line";

/**
 * One quiet line under how a person looks. It opens what is rarely needed:
 * whose device this is, their year and sex, and taking them out.
 */
export function AboutPerson({
  spaceKey,
  person,
  isMe,
  isAlone,
}: {
  spaceKey: string;
  person: Person;
  /** Whether this device is theirs. */
  isMe: boolean;
  /** With one person there is nobody to tell apart. */
  isAlone: boolean;
}) {
  const [isOpen, setOpen] = useState(false);
  const [isOddYear, setOddYear] = useState(false);
  const typed = useKept(isOpen);
  const thisYear = new Date().getFullYear();
  const notSaved = `Not saved: use a year from ${EARLIEST_BIRTH_YEAR} to ${thisYear}`;

  return (
    <>
      <button
        type="button"
        className={SETTING_LINE}
        onClick={() => setOpen(true)}
      >
        <SettingLine title="About" value={detailFacts(person).join(", ")} />
      </button>
      <SmallPanel
        label={`About ${person.name}`}
        title={
          <h2 className={cn(PANEL_TITLE, "as-typed")}>About {person.name}</h2>
        }
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={() => {
          // Said again outside, for a year that was left half typed.
          if (isOddYear) toast(notSaved, { tone: "problem" });
          setOddYear(false);
          setOpen(false);
        }}
      >
        {!isAlone && (
          <WhoseDevice spaceKey={spaceKey} person={person} isMe={isMe} />
        )}
        <SlidingSegments
          label="Sex"
          className="mt-3"
          value={person.sex ?? ""}
          options={SEX_CHOICES}
          onChange={(value) =>
            saved(() =>
              changePerson(spaceKey, person.id, {
                sex: (value || null) as PersonSex | null,
              }),
            )
          }
        />
        <div className="mt-2 rounded-2xl bg-white">
          <FieldRow
            label="Year of birth"
            value={person.birth_year?.toString() ?? ""}
            placeholder="1992"
            max={4}
            oneLine
            numeric
            kept={typed}
            onSave={async (words) => {
              const birth_year = readBirthYear(words, thisYear);
              setOddYear(birth_year === undefined);
              // One that can't be right is not saved, and keeps nobody here.
              return (
                birth_year === undefined ||
                saved(() => changePerson(spaceKey, person.id, { birth_year }))
              );
            }}
          />
        </div>
        <p
          aria-live="polite"
          // One line either way: nothing moves under a finger about to tap.
          className={cn(
            "mt-2 min-h-5 px-1.5 text-sm",
            isOddYear ? "text-clay" : "text-muted-foreground",
          )}
        >
          {isOddYear
            ? `${notSaved}.`
            : "Optional. Packing suggestions go by sex."}
        </p>
        <div className="mt-3">
          <ConfirmButton
            action={removePerson.bind(null, spaceKey, person.id)}
            confirmLabel="Remove, and keep their things"
            pendingLabel="Removing…"
          >
            Remove
          </ConfirmButton>
        </div>
      </SmallPanel>
    </>
  );
}

/**
 * Whether this is the person who uses this device, whose things then come
 * first. Saying so on someone else is how it is changed, so there is nothing
 * to switch off.
 */
function WhoseDevice({
  spaceKey,
  person,
  isMe,
}: {
  spaceKey: string;
  person: Person;
  isMe: boolean;
}) {
  return (
    <div aria-live="polite" className="mt-2">
      {isMe ? (
        <p className="flex min-h-11 items-center gap-1.5 px-1.5 text-[15px] font-semibold">
          <Check className="size-4 shrink-0" aria-hidden />
          This is you on this device
        </p>
      ) : (
        <ActionButton
          action={setMe.bind(null, spaceKey, person.id)}
          className="btn btn-quiet"
        >
          This is me
        </ActionButton>
      )}
    </div>
  );
}
