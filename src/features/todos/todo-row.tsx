import { ActionForm } from "@/components/action-form";
import { Field } from "@/components/field";
import { RemoveButton } from "@/components/remove-button";
import { Sheet } from "@/components/sheet";
import { Face, WhoPicker } from "@/features/spaces/who-picker";
import type { Person, Todo } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { deleteTodo, restoreTodo, setTodoDone, updateTodo } from "./actions";
import { TodoTick } from "./todo-tick";

/** What a row says: the to-do, and under it by when. */
export function TodoWords({
  title,
  due,
  isDone = false,
}: {
  title: string;
  due: string | null;
  isDone?: boolean;
}) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span
        className={`as-typed ${isDone ? "text-muted-foreground line-through" : "font-semibold"}`}
      >
        {title}
      </span>
      {due && (
        <span className="text-xs text-muted-foreground">
          By {formatShortDay(due)}
        </span>
      )}
    </span>
  );
}

export function TodoRow({
  todo,
  people,
  spaceKey,
}: {
  todo: Todo;
  people: Person[];
  spaceKey: string;
}) {
  const owner = people.find((person) => person.id === todo.person_id);

  return (
    <li data-todo={todo.id} className="flex items-center">
      <TodoTick
        id={todo.id}
        title={todo.title}
        isDone={todo.done}
        setDone={setTodoDone.bind(null, spaceKey, todo.id)}
      />
      <Sheet
        title="Edit to-do"
        triggerClassName="flex min-h-14 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 pr-2 text-left"
        trigger={
          <>
            <TodoWords
              title={todo.title}
              due={todo.due_date}
              isDone={todo.done}
            />
            {owner && (
              <>
                <span className="sr-only">for {owner.name}</span>
                <Face person={owner} className="size-8" />
              </>
            )}
          </>
        }
      >
        <ActionForm
          action={updateTodo.bind(null, spaceKey, todo.id)}
          submitLabel="Save"
          className="space-y-4"
          footer={
            <RemoveButton
              remove={deleteTodo.bind(null, spaceKey, todo.id)}
              restore={restoreTodo.bind(null, spaceKey)}
              gone="To-do deleted"
            >
              Delete
            </RemoveButton>
          }
        >
          <Field label="To do">
            <input
              name="title"
              className="input"
              required
              maxLength={160}
              defaultValue={todo.title}
            />
          </Field>
          <WhoPicker people={people} value={todo.person_id} nobody="Anyone" />
          <Field label="By" hint="optional">
            <input
              type="date"
              name="due_date"
              className="input"
              defaultValue={todo.due_date ?? ""}
            />
          </Field>
          <Field label="Notes" hint="optional">
            <textarea
              name="notes"
              className="input"
              rows={2}
              maxLength={2000}
              defaultValue={todo.notes ?? ""}
            />
          </Field>
        </ActionForm>
      </Sheet>
    </li>
  );
}
