import type { Metadata } from "next";
import { AddAnything } from "@/features/add-plan/add-anything";
import { TitleBar } from "@/features/navigation/title-bar";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { sceneOfTrip } from "@/features/pictures/trip-scenery";
import { listPeople } from "@/features/spaces/queries";
import { listTodos } from "@/features/todos/queries";
import { TodoList } from "@/features/todos/todo-list";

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
        add={<AddAnything page="todos" />}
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
  return (
    <TodoList
      spaceKey={spaceKey}
      tripId={tripId}
      todos={todos}
      people={people}
      scene={scene}
    >
      <SceneryPicture
        scene={scene}
        className="fixed inset-0 -z-1 h-lvh w-full"
      />
    </TodoList>
  );
}
