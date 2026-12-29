import { ListChecks } from "lucide-react";
import type { Metadata } from "next";
import { Empty } from "@/components/empty";
import { QuickAdd } from "@/components/quick-add";
import { AddButton } from "@/features/navigation/add-button";
import { TitleBar } from "@/features/navigation/title-bar";
import { listPeople } from "@/features/spaces/queries";
import { addTodo } from "@/features/todos/actions";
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
  const [todos, people] = await Promise.all([
    listTodos(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  return (
    <div className="space-y-6">
      {todos.length === 0 && (
        <Empty icon={ListChecks} title="No to-dos yet">
          Things to sort out before you leave: bookings, errands, who waters the
          plants.
        </Empty>
      )}
      {open.length > 0 && (
        <ul className="card px-1 py-1">
          {open.map((todo) => (
            <TodoRow
              key={todo.id}
              todo={todo}
              people={people}
              spaceKey={spaceKey}
            />
          ))}
        </ul>
      )}
      {done.length > 0 && (
        <section>
          <h2 className="eyebrow mb-2">Done</h2>
          <ul className="card px-1 py-1">
            {done.map((todo) => (
              <TodoRow
                key={todo.id}
                todo={todo}
                people={people}
                spaceKey={spaceKey}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
