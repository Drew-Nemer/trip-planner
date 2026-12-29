"use client";

import { Check } from "lucide-react";
import { useState } from "react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { SlidingSegments } from "@/components/kit/motion";
import { setMe } from "@/features/accounts/actions";
import { removePerson, setAvatar } from "@/features/spaces/actions";
import { FigurePicker } from "@/features/spaces/figure-picker";
import type { Person } from "@/lib/database.types";
import { updatePerson } from "./actions";
import { PersonForm } from "./person-form";

type Part = "body" | "hair" | "about";

const PARTS: { value: Part; label: string }[] = [
  { value: "body", label: "Body" },
  { value: "hair", label: "Hair" },
  { value: "about", label: "About" },
];

/** Everything about one person, a third of it at a time. */
export function PersonPanel({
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
  const [part, setPart] = useState<Part>("body");
  return (
    <div className="space-y-5">
      <SlidingSegments
        label={`About ${person.name}`}
        options={PARTS}
        value={part}
        onChange={(next) => setPart(next as Part)}
      />
      {part === "about" ? (
        <>
          {!isAlone && (
            <WhoseDevice spaceKey={spaceKey} person={person} isMe={isMe} />
          )}
          <PersonForm
            action={updatePerson.bind(null, spaceKey, person.id)}
            person={person}
            footer={
              <ConfirmButton
                action={removePerson.bind(null, spaceKey, person.id)}
                confirmLabel="Remove, and keep their things"
                pendingLabel="Removing…"
              >
                Remove
              </ConfirmButton>
            }
          />
        </>
      ) : (
        <FigurePicker
          name={person.name}
          avatar={person.avatar}
          part={part}
          onChange={setAvatar.bind(null, spaceKey, person.id)}
        />
      )}
    </div>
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
    <div aria-live="polite">
      {isMe ? (
        <p className="flex min-h-11 items-center gap-1.5 text-[15px] font-semibold">
          <Check className="size-4 shrink-0" aria-hidden />
          This is you on this device
        </p>
      ) : (
        <ActionButton
          action={setMe.bind(null, spaceKey, person.id)}
          className="chip min-h-11 cursor-pointer font-semibold"
        >
          This is me
        </ActionButton>
      )}
    </div>
  );
}
