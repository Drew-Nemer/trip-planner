import { Check } from "lucide-react";
import { ActionButton } from "@/components/action-button";
import { ConfirmButton } from "@/components/confirm-button";
import { Sheet } from "@/components/sheet";
import { setMe } from "@/features/accounts/actions";
import { removePerson } from "@/features/spaces/actions";
import type { Person } from "@/lib/database.types";
import { updatePerson } from "./actions";
import { detailFacts } from "./details";
import { PersonForm } from "./person-form";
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
  return (
    <Sheet
      title={`About ${person.name}`}
      triggerClassName={SETTING_LINE}
      trigger={
        <SettingLine title="About" value={detailFacts(person).join(", ")} />
      }
    >
      <div className="space-y-5">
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
      </div>
    </Sheet>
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
          className="btn btn-quiet"
        >
          This is me
        </ActionButton>
      )}
    </div>
  );
}
