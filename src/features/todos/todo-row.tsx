import { ActionForm } from "@/components/action-form";
import { CheckToggle } from "@/components/check-toggle";
import { ConfirmButton } from "@/components/confirm-button";
import { Field } from "@/components/field";
import { Sheet } from "@/components/sheet";
import type { Person, Todo } from "@/lib/database.types";
import { formatShortDay } from "@/lib/dates";
import { deleteTodo, setTodoDone, updateTodo } from "./actions";

export function TodoRow({
  todo,
  people,
  spaceKey,
}: {
  todo: Todo;
  people: Person[];
  spaceKey: string;
}) {
  const owner = people.find((person) => person.id === todo.person_id)?.name;
  const meta = [owner, todo.due_date ? formatShortDay(todo.due_date) : null]
    .filter(Boolean)
    .join(" · ");

  return (
    <li className="flex items-center">
      <CheckToggle
        checked={todo.done}
        onChange={setTodoDone.bind(null, spaceKey, todo.id)}
        label={`${todo.title} done`}
      />
      <Sheet
        title="Edit to-do"
        triggerClassName="flex min-h-11 min-w-0 flex-1 cursor-pointer flex-col justify-center py-2 pr-3 text-left"
        trigger={
          <>
            <span
              className={todo.done ? "text-muted-foreground line-through" : ""}
            >
              {todo.title}
            </span>
            {meta && (
              <span className="text-xs text-muted-foreground">{meta}</span>
            )}
          </>
        }
      >
        <ActionForm
          action={updateTodo.bind(null, spaceKey, todo.id)}
          submitLabel="Save"
          className="space-y-4"
          footer={
            <ConfirmButton
              action={deleteTodo.bind(null, spaceKey, todo.id)}
              confirmLabel="Tap again to delete"
            >
              Delete
            </ConfirmButton>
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
          <div className="grid grid-cols-2 gap-3">
            <Field label="Who">
              <select
                name="person_id"
                className="input"
                defaultValue={todo.person_id ?? ""}
              >
                <option value="">Anyone</option>
                {people.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.name}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="By" hint="optional">
              <input
                type="date"
                name="due_date"
                className="input"
                defaultValue={todo.due_date ?? ""}
              />
            </Field>
          </div>
          <Field label="Notes" hint="optional">
            <textarea
              name="notes"
              className="input"
              rows={3}
              maxLength={2000}
              defaultValue={todo.notes ?? ""}
            />
          </Field>
        </ActionForm>
      </Sheet>
    </li>
  );
}
