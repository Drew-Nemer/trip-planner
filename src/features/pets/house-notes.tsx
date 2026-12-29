import Image from "next/image";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { NamePlate } from "@/components/kit/day";
import { Sheet } from "@/components/sheet";
import { SHADOW, STANDS } from "@/features/pictures/scene-and-panel";
import house from "@/features/pictures/standing/house.webp";
import { cn } from "@/lib/utils";
import { setSitterNotes } from "./actions";

/**
 * The house in the scene. A tap opens what a sitter needs that is not about
 * one pet. It belongs to the household, so it is written once and sent with
 * every trip's list.
 */
export function HouseNotes({
  spaceKey,
  notes,
}: {
  spaceKey: string;
  notes: string | null;
}) {
  return (
    <Sheet
      title="Around the house"
      triggerLabel={
        notes ? "Around the house: notes for a sitter" : "Add house notes"
      }
      triggerClassName={cn(STANDS, "w-full")}
      trigger={
        <>
          <span className={cn(SHADOW, "before:-bottom-1")}>
            <Image src={house} alt="" unoptimized className="relative" />
          </span>
          <NamePlate
            empty={!notes}
            className={cn("mt-1.5", !notes && "text-muted-foreground!")}
          >
            House notes
          </NamePlate>
        </>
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
  );
}
