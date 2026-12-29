import { Pencil } from "lucide-react";
import { Suspense } from "react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { SavedAccounts } from "@/features/accounts/saved-accounts";
import { ShareLink } from "@/features/spaces/share-link";
import { SupportLinks } from "@/features/support/support-links";
import type { Space } from "@/lib/database.types";
import { routes } from "@/lib/routes";
import { renameSpace } from "./actions";

/**
 * What belongs to the household as a whole: its name, the link that opens
 * it, and the Google accounts it is saved to. Nothing here needs signing in.
 */
export function SettingsSection({
  spaceKey,
  space,
}: {
  spaceKey: string;
  space: Space;
}) {
  return (
    <section id="settings" className="mt-10 scroll-mt-6">
      <h2 className="font-display text-2xl">Settings</h2>

      <div className="mt-2 flex min-h-14 items-center gap-3 border-b border-border py-2.5">
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-muted-foreground">
            Household name
          </p>
          <p className="as-typed truncate">{space.name}</p>
        </div>
        <Sheet
          title="Household name"
          triggerLabel="Rename the household"
          triggerClassName="tool -mr-2.5 shrink-0"
          trigger={
            <>
              <Pencil className="size-4" aria-hidden /> Rename
            </>
          }
        >
          <ActionForm
            action={renameSpace.bind(null, spaceKey)}
            submitLabel="Save"
            className="space-y-4"
          >
            <Field label="Name">
              <input
                name="name"
                className="input"
                required
                maxLength={80}
                defaultValue={space.name}
                autoComplete="off"
              />
            </Field>
            <p className="text-[13px] text-muted-foreground">
              Shown at the top of your trips, and in a Google account these
              trips are saved to.
            </p>
          </ActionForm>
        </Sheet>
      </div>

      <div id="sharing" className="scroll-mt-6 py-4">
        <p className="text-[13px] font-semibold text-muted-foreground">
          Invite link
        </p>
        <p className="mt-1 text-[15px] text-muted-foreground">
          Anyone with the invite link can see and edit everything here. Share it
          only with the people coming along.
        </p>
        <div className="mt-3">
          <ShareLink spaceKey={spaceKey} />
        </div>
        {/* Reads nothing about who is signed in while the page is drawn. */}
        <Suspense fallback={null}>
          <SavedAccounts
            spaceKey={spaceKey}
            backTo={`${routes.profile(spaceKey)}#sharing`}
          />
        </Suspense>
      </div>
      <SupportLinks spaceKey={spaceKey} />
    </section>
  );
}
