import type { Metadata } from "next";
import { QuickAdd } from "@/components/quick-add";
import { listPeople } from "@/features/spaces/queries";
import { addTodo } from "@/features/todos/actions";
import { listTodos } from "@/features/todos/queries";
import { TodoRow } from "@/features/todos/todo-row";

export const metadata: Metadata = { title: "To-dos" };

export default async function TodosPage({
  params,
}: {
  params: Promise<{ spaceKey: string; tripId: string }>;
}) {
  const { spaceKey, tripId } = await params;
  const [todos, people] = await Promise.all([
    listTodos(spaceKey, tripId),
    listPeople(spaceKey),
  ]);
  const open = todos.filter((todo) => !todo.done);
  const done = todos.filter((todo) => todo.done);

  return (
    <div className="space-y-6">
      <QuickAdd
        onAdd={addTodo.bind(null, spaceKey, tripId)}
        label="Add a to-do"
        placeholder="Book the dog sitter"
      />
      {todos.length === 0 && (
        <p className="card p-6 text-muted-foreground">
          Things to sort out before you leave: bookings, errands, who is
          watering the plants.
        </p>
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
