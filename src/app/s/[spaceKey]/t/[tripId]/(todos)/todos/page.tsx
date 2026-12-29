import { ChevronDown } from "lucide-react";
import type { Metadata } from "next";
import { frost } from "@/components/kit/day/frost";
import { QuickAdd } from "@/components/quick-add";
import { AddButton } from "@/features/navigation/add-button";
import { TitleBar } from "@/features/navigation/title-bar";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { sceneOfTrip } from "@/features/pictures/trip-scenery";
import { listPeople } from "@/features/spaces/queries";
import { addTodo } from "@/features/todos/actions";
import { AllDone } from "@/features/todos/all-done";
import { TODO_COLUMN } from "@/features/todos/column";
import { listTodos } from "@/features/todos/queries";
import { TodoRow } from "@/features/todos/todo-row";

export const metadata: Metadata = { title: "To-dos" };

type Props = {
  params: Promise<{ spaceKey: string; tripId: string }>;
};

export default async function TodosPage(props: Props) {
  const { spaceKey, tripId } = await props.params;
  return (
    <>
      <TitleBar
        spaceKey={spaceKey}
        tripId={tripId}
        title="To-dos"
        add={
          <span data-tour="todo-add" className="inline-flex">
            <AddButton adds="To-do" title="Add a to-do">
              <QuickAdd
                onAdd={addTodo.bind(null, spaceKey, tripId)}
                label="Add a to-do"
                placeholder="Book the dog sitter"
              />
            </AddButton>
          </span>
        }
      />
      <Todos {...props} />
    </>
  );
}

async function Todos({ params }: Props) {
  const { spaceKey, tripId } = await params;
  const [todos, people, scene] = await Promise.all([
    listTodos(spaceKey, tripId),
    listPeople(spaceKey),
    sceneOfTrip(spaceKey, tripId),
  ]);
  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  const rows = (list: typeof todos) =>
    list.map((todo) => (
      <TodoRow key={todo.id} todo={todo} people={people} spaceKey={spaceKey} />
    ));

  return (
    <AllDone
      over={open.length === 0 && done.length > 0}
      count={done.length}
      scene={scene}
    >
      <SceneryPicture
        scene={scene}
        className="fixed inset-0 -z-1 h-lvh w-full"
      />
      <div className={TODO_COLUMN}>
        <div className={`${frost("open")} rounded-3xl px-2 py-1`}>
          {todos.length === 0 && (
            <p className="px-3 pt-4 pb-1 text-muted-foreground">
              Things to sort out before you leave: bookings, errands, who waters
              the plants.
            </p>
          )}
          <ul className="[&>li+li]:border-t [&>li+li]:border-border">
            {rows(open)}
            <li>
              <QuickAdd
                line
                onAdd={addTodo.bind(null, spaceKey, tripId)}
                label={open.length === 0 ? "Type a to-do" : "Type the next one"}
              />
            </li>
          </ul>
          {done.length > 0 && (
            // What is done folds away, and stands open once nothing else is left.
            <details
              className="group/done border-t border-border"
              open={open.length === 0}
            >
              <summary className="flex min-h-12 cursor-pointer list-none items-center gap-2 rounded-lg px-3 font-semibold text-muted-foreground [&::-webkit-details-marker]:hidden">
                {done.length} done
                <ChevronDown
                  className="size-4 transition-transform group-open/done:rotate-180"
                  aria-hidden
                />
              </summary>
              <ul className="[&>li+li]:border-t [&>li+li]:border-border">
                {rows(done)}
              </ul>
            </details>
          )}
        </div>
      </div>
    </AllDone>
  );
}
