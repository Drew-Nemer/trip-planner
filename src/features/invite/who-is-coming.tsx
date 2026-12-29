"use client";

import { Plus } from "lucide-react";
import {
  type KeyboardEvent,
  type ReactNode,
  startTransition,
  useOptimistic,
  useRef,
  useState,
} from "react";
import { saved } from "@/components/save-failed";
import {
  CrowdRow,
  NamePlate,
  PLATE_FIELD,
  Someone,
} from "@/features/first-look/crowd-row";
import { SCENE_PANEL } from "@/features/first-look/scene-page";
import { SomeoneNew } from "@/features/first-look/someone-new";
import { Plate, Stander } from "@/features/first-look/stander";
import { figureOf } from "@/features/spaces/avatar";
import { sameName } from "@/features/spaces/names";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { cn } from "@/lib/utils";
import { SendLink } from "./send-link";

const TALL = 400;

type Coming = {
  id: string;
  name: string;
  /** Their figure, already drawn. Without one they have just been added. */
  figure?: ReactNode;
};

/**
 * "Who's coming": everyone stands there by name, someone new steps in as
 * soon as their name is typed, and one button sends the link to whoever is
 * picked. Typing a name is enough to plan and pack for them.
 */
export function WhoIsComing({
  spaceKey,
  trip,
  people,
  me,
  onAdd,
}: {
  spaceKey: string;
  trip: { id: string; name: string };
  people: Coming[];
  /** The one using this device, who needs no link. Null when nobody said. */
  me: string | null;
  onAdd: (personId: string, name: string) => Promise<unknown>;
}) {
  const [shown, showAlso] = useOptimistic(people, (list, person: Coming) => [
    ...list,
    person,
  ]);
  const others = shown.filter(({ id }) => id !== me);
  const [picked, setPicked] = useState<string>();
  const [typed, setTyped] = useState<string | null>(null);
  // Set by a key that ends the typing, for the blur that follows it.
  const done = useRef(false);
  // Until this device has said who uses it, the link is for whoever gets it.
  const guest =
    others.find(({ id }) => id === picked) ?? (me ? others[0] : undefined);
  const asking = typed !== null;
  const called = typed?.trim() || guest?.name;

  function finish() {
    const name = typed?.trim();
    setTyped(null);
    if (!name) return;
    const known = shown.find((person) => sameName(person.name, name));
    if (known) return setPicked(known.id);
    // The page makes the id, so that the link can already say who it is for.
    const id = crypto.randomUUID();
    setPicked(id);
    startTransition(async () => {
      showAlso({ id, name });
      const kept = await saved(() => onAdd(id, name));
      // What was typed is there to send again.
      if (!kept) startTransition(() => setTyped(name));
    });
  }

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      done.current = true;
      setTyped(null);
    }
    if (event.key === "Enter") {
      event.preventDefault();
      event.currentTarget.blur();
    }
  }

  return (
    <>
      <CrowdRow count={shown.length + 1} apart={156}>
        {shown.map((person) => {
          const meant = person.id === guest?.id && !asking;
          return (
            <Someone
              key={person.id}
              arrives={!person.figure}
              front={meant}
              figure={
                person.figure ?? (
                  <Stander
                    looks={PLAIN_CLOTHES}
                    figure={figureOf(null)}
                    tall={TALL}
                  />
                )
              }
              choice={
                person.id === me ? undefined : (
                  <input
                    type="radio"
                    name="guest"
                    className="sr-only"
                    aria-label={person.name}
                    checked={meant}
                    onChange={() => setPicked(person.id)}
                  />
                )
              }
              plate={<NamePlate chosen={meant}>{person.name}</NamePlate>}
            />
          );
        })}
        <Someone
          key="new"
          figure={<SomeoneNew tall={TALL} />}
          choice={
            asking ? undefined : (
              <button
                type="button"
                className="sr-only"
                onClick={() => {
                  done.current = false;
                  setTyped("");
                }}
              >
                Add someone
              </button>
            )
          }
          plate={
            asking ? (
              <input
                className={PLATE_FIELD}
                aria-label="Their first name"
                placeholder="First name"
                maxLength={40}
                autoComplete="off"
                autoCapitalize="words"
                enterKeyHint="done"
                // biome-ignore lint/a11y/noAutofocus: they have just asked to type it
                autoFocus
                value={typed ?? ""}
                onChange={(event) => setTyped(event.target.value)}
                onKeyDown={onKeyDown}
                onBlur={() => {
                  if (!done.current) finish();
                }}
              />
            ) : (
              <Plate>
                <Plus className="-ml-1 mr-1 size-4" aria-hidden />
                <span aria-hidden>Add</span>
              </Plate>
            )
          }
        />
      </CrowdRow>
      <div className={cn(SCENE_PANEL, "text-center")}>
        <p className="mb-3 text-[15px] font-semibold text-balance">
          {called ? (
            <>
              <span className="as-typed">{called}</span> sees all your trips and
              can plan too.
            </>
          ) : (
            "They’ll see all your trips and can plan too."
          )}
        </p>
        <SendLink
          spaceKey={spaceKey}
          trip={trip}
          from={{ by: me ?? undefined, to: guest?.id }}
          guest={called}
        />
      </div>
    </>
  );
}
