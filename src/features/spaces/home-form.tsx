import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import type { Space } from "@/lib/database.types";
import { saveHome } from "./actions";
import { homeNotFound } from "./home";

/** Where the household's trips start from, for the first drive of each. */
export function HomeForm({
  spaceKey,
  space,
}: {
  spaceKey: string;
  space: Space;
}) {
  return (
    <ActionForm
      action={saveHome.bind(null, spaceKey)}
      submitLabel="Save"
      className="space-y-4"
    >
      <Field label="Town or address" hint="a town is enough">
        <input
          key={space.home}
          name="home"
          className="input"
          maxLength={200}
          defaultValue={space.home ?? ""}
          placeholder="Burlington, VT"
          autoComplete="off"
        />
      </Field>
      {homeNotFound(space) && (
        <p className="text-sm text-clay">
          The map didn’t find this one. Try the town and state.
        </p>
      )}
      <p className="text-sm text-muted-foreground">
        It gives the first drive of a trip its travel time. It is looked up on
        OpenStreetMap’s free map, and anyone with your private link can see it.
        Leave it empty to remove it.
      </p>
    </ActionForm>
  );
}
