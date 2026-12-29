"use client";

import { Shapes, Trash2 } from "lucide-react";
import { type ReactNode, useOptimistic, useState, useTransition } from "react";
import { PanelName, useKept } from "@/components/kit/panel-words";
import { PANEL_TITLE, SmallPanel } from "@/components/kit/small-panel";
import { toast } from "@/components/kit/toast-store";
import { saved } from "@/components/save-failed";
import { FieldRow } from "@/components/saved-field";
import type { Pet } from "@/lib/database.types";
import {
  bringPetBack,
  changePet,
  type DeletedPet,
  deletePet,
  type PetChanges,
} from "./actions";
import { isJustAdded, rememberAdded } from "./just-added";
import { PET_KINDS } from "./kinds";
import { NewPet, PetKinds } from "./pet-kinds";
import { PetPicture } from "./pet-picture";

const NOTES = [
  { name: "feeding", label: "Feeding", example: "Half a cup, twice a day" },
  { name: "medication", label: "Medication", example: "One tablet at dinner" },
  { name: "vet", label: "Vet", example: "Name and phone number" },
  { name: "notes", label: "Good to know", example: "Hides under the bed" },
] as const;

/**
 * A button that opens the panel for one pet. A tap in it does what it says
 * and typed words save themselves. Another kind and deleting it wait behind
 * the three dots.
 */
export function EditPet({
  pet: savedPet,
  spaceKey,
  trigger,
  triggerClassName,
  triggerLabel,
  opensWhenNew = false,
}: {
  pet: Pet;
  spaceKey: string;
  trigger: ReactNode;
  triggerClassName: string;
  /** For a trigger that shows only a picture. */
  triggerLabel?: string;
  /** Opens by itself for a pet that was just added here, to name it. */
  opensWhenNew?: boolean;
}) {
  const [isNew] = useState(() => opensWhenNew && isJustAdded(savedPet.id));
  const [isOpen, setOpen] = useState(isNew);
  const [picksKind, setPicksKind] = useState(false);
  const [pet, show] = useOptimistic(savedPet, (now: Pet, to: PetChanges) => ({
    ...now,
    ...to,
  }));
  const [, startTransition] = useTransition();
  const typed = useKept(isOpen);
  // It is called "Cat" until someone says what the cat is called.
  const isUnnamed = pet.name === PET_KINDS[pet.kind].label;

  const close = () => {
    rememberAdded(null);
    setPicksKind(false);
    setOpen(false);
  };

  const remove = () =>
    startTransition(async () => {
      let gone: DeletedPet | null = null;
      const isDone = await saved(async () => {
        gone = await deletePet(spaceKey, pet.id);
      });
      if (!isDone) return;
      close();
      const whole = gone as DeletedPet | null;
      if (!whole) return;
      toast(`${pet.name} deleted`, {
        action: {
          label: "Undo",
          onClick: () => saved(() => bringPetBack(spaceKey, whole)),
        },
      });
    });

  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        aria-label={triggerLabel}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <SmallPanel
        label={`Change ${pet.name}`}
        isOpen={isOpen}
        mayClose={typed.keep}
        onClose={close}
        onBack={picksKind ? () => setPicksKind(false) : undefined}
        acts={
          picksKind
            ? []
            : [
                {
                  label: "Another kind",
                  icon: Shapes,
                  onChoose: async () => {
                    if (await typed.keep()) setPicksKind(true);
                  },
                },
                { label: "Delete", icon: Trash2, onChoose: remove },
              ]
        }
        title={
          picksKind ? (
            <h2 className={PANEL_TITLE}>Another kind</h2>
          ) : (
            <PanelName
              key={pet.name}
              label="Name of the pet"
              name={pet.name}
              ownName={isUnnamed ? "" : pet.name}
              max={40}
              startsTyping={isNew && isUnnamed}
              kept={typed}
              onSave={async (name) =>
                // A pet always has a name: none typed leaves it as it was.
                !name.trim() ||
                saved(() => changePet(spaceKey, pet.id, { name }))
              }
            />
          )
        }
      >
        {picksKind ? (
          <PetKinds
            chosen={pet.kind}
            onPick={(kind) => {
              setPicksKind(false);
              startTransition(async () => {
                const to = isUnnamed
                  ? { kind, name: PET_KINDS[kind].label }
                  : { kind };
                show(to);
                await saved(() => changePet(spaceKey, pet.id, to));
              });
            }}
          />
        ) : (
          <>
            <PetPicture kind={pet.kind} className="mx-auto my-2 h-28" />
            <h3 className="pl-1.5 text-[15px] font-bold">Care notes</h3>
            <ul className="mt-1.5 divide-y divide-border rounded-2xl bg-white">
              {NOTES.map(({ name, label, example }) => (
                <li key={name}>
                  <FieldRow
                    label={label}
                    value={pet[name]}
                    placeholder={example}
                    max={1000}
                    kept={typed}
                    onSave={(words) =>
                      saved(() =>
                        changePet(spaceKey, pet.id, { [name]: words }),
                      )
                    }
                  />
                </li>
              ))}
            </ul>
          </>
        )}
      </SmallPanel>
    </>
  );
}

/** What stands in for a pet when there is none. A tap offers every kind. */
export function AddPet({
  spaceKey,
  triggerClassName,
  trigger,
}: {
  spaceKey: string;
  triggerClassName: string;
  trigger: ReactNode;
}) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        className={triggerClassName}
        onClick={() => setOpen(true)}
      >
        {trigger}
      </button>
      <SmallPanel
        label="Add a pet"
        title={<h2 className={PANEL_TITLE}>Add a pet</h2>}
        isOpen={isOpen}
        onClose={() => setOpen(false)}
      >
        <NewPet spaceKey={spaceKey} />
      </SmallPanel>
    </>
  );
}
