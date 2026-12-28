import { Home } from "lucide-react";
import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import { saveHome } from "./actions";
import { homeNotFound } from "./home";
import { getSpace } from "./queries";

/** Where the household's trips start from, for the first drive of each. */
export async function HomeSection({ spaceKey }: { spaceKey: string }) {
  const space = await getSpace(spaceKey);
  return (
    <section id="home" className="mt-10">
      <h2 className="font-display text-2xl">Home</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Where your trips start. It gives the first drive of a trip its travel
        time and a time to leave by.
      </p>
      <div className="mt-4">
        <Sheet
          title="Where you leave from"
          triggerClassName={`chip min-h-11 max-w-full cursor-pointer hover:border-pine/40 ${space.home ? "" : "border-dashed text-muted-foreground"}`}
          trigger={
            <>
              <Home className="size-4 shrink-0" aria-hidden />
              <span className="truncate">{space.home ?? "Add home"}</span>
            </>
          }
        >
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
            <p className="text-sm text-muted-foreground">
              It is looked up on OpenStreetMap’s free map, and anyone with your
              private link can see it. Leave it empty to remove it.
            </p>
          </ActionForm>
        </Sheet>
        {homeNotFound(space) && (
          <p className="mt-2 text-sm text-clay">
            The map didn’t find this one. Try the town and state.
          </p>
        )}
      </div>
    </section>
  );
}
