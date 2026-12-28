import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { setSitterNotes } from "./actions";

/**
 * What a sitter needs that is not about one pet. It belongs to the
 * household, so it is written once and sent with every trip's list.
 */
export function HouseNotes({
  spaceKey,
  notes,
}: {
  spaceKey: string;
  notes: string | null;
}) {
  return (
    <section aria-labelledby="house-notes">
      <h2 id="house-notes" className="eyebrow mb-2">
        Around the house
      </h2>
      <Sheet
        title="Around the house"
        triggerClassName="card block w-full cursor-pointer px-4 py-3 text-left hover:bg-accent"
        trigger={
          notes ? (
            <span className="as-typed block whitespace-pre-line">{notes}</span>
          ) : (
            <span className="text-muted-foreground">
              Keys, the alarm, who to call
            </span>
          )
        }
      >
        <ActionForm
          action={setSitterNotes.bind(null, spaceKey)}
          submitLabel="Save"
          className="space-y-4"
        >
          <Field label="What a sitter should know" hint="kept for every trip">
            <textarea
              name="sitter_notes"
              className="input"
              rows={5}
              maxLength={2000}
              defaultValue={notes ?? ""}
              placeholder="The spare key is with Sam next door. Bins go out on Thursday."
            />
          </Field>
        </ActionForm>
      </Sheet>
    </section>
  );
}
