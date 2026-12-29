import {
  createContext,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";
import type { Todo } from "@/lib/database.types";

/** How long after the last tick was saved the ticked rows leave, in ms. */
const REST = 1000;

type StaysPut = (id: string, save: () => Promise<unknown>) => Promise<void>;

/** Saves a tick, and keeps its row where it is while more are being ticked. */
export const StaysPutContext = createContext<StaysPut>(async (_, save) => {
  await save();
});

export const useStaysPut = () => use(StaysPutContext);

/**
 * The cursor was on a row that is about to leave: it goes to the next one
 * that stays, or else the one before, and not back to the top of the page.
 */
function moveOn(leaves: (id: string | undefined) => boolean) {
  const row = document.activeElement?.closest<HTMLElement>("[data-todo]");
  if (!row?.parentElement || !leaves(row.dataset.todo)) return;
  const rows = [
    ...row.parentElement.querySelectorAll<HTMLElement>("[data-todo]"),
  ];
  const at = rows.indexOf(row);
  const stays = (one: HTMLElement) => !leaves(one.dataset.todo);
  const next = rows.slice(at).find(stays) ?? rows.slice(0, at).findLast(stays);
  next?.querySelector<HTMLInputElement>("input[type=checkbox]")?.focus();
}

/**
 * Splits the to-dos into open and done. A row that is ticked stays in its
 * place until a moment after the last tick, so that three quick taps from the
 * top down never land on a row that has just moved up.
 */
export function useSplitTodos(todos: Todo[]) {
  // The rows that stay, each with whether it was done before the tap.
  const [staying, setStaying] = useState<ReadonlyMap<string, boolean>>(
    new Map(),
  );
  const saving = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const latest = useRef({ todos, staying });

  useEffect(() => {
    latest.current = { todos, staying };
  }, [todos, staying]);
  useEffect(() => () => clearTimeout(timer.current), []);

  const staysPut = useCallback<StaysPut>(async (id, save) => {
    const wasDone = latest.current.todos.find((one) => one.id === id)?.done;
    setStaying((now) =>
      now.has(id) ? now : new Map(now).set(id, wasDone ?? false),
    );
    clearTimeout(timer.current);
    saving.current++;
    try {
      await save();
    } finally {
      saving.current--;
      if (saving.current === 0) {
        timer.current = setTimeout(() => {
          const { todos, staying } = latest.current;
          moveOn((id) =>
            todos.some(
              (one) =>
                one.id === id && (staying.get(one.id) ?? one.done) !== one.done,
            ),
          );
          setStaying(new Map());
        }, REST);
      }
    }
  }, []);

  const isDone = (todo: Todo) => staying.get(todo.id) ?? todo.done;
  return {
    open: todos.filter((todo) => !isDone(todo)),
    done: todos.filter(isDone),
    staysPut,
  };
}
