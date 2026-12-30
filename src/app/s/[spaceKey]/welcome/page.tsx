import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RememberSpace } from "@/components/resume-link";
import { NewTrip } from "@/features/first-look/new-trip";
import {
  SCENE_CORNER,
  ScenePage,
  SceneTitle,
  SceneTop,
} from "@/features/first-look/scene-page";
import { Stander } from "@/features/first-look/stander";
import type { BagKind } from "@/features/packing/bags";
import { listHouseholdBags } from "@/features/packing/queries";
import { listPets } from "@/features/pets/queries";
import { setAvatar } from "@/features/spaces/actions";
import { figureOf } from "@/features/spaces/avatar";
import { getMe } from "@/features/spaces/me";
import { NO_NAME } from "@/features/spaces/names";
import { PLAIN_CLOTHES } from "@/features/spaces/plain-clothes";
import { getSpace, listPeople } from "@/features/spaces/queries";
import {
  keepName,
  keepUsual,
  sayName,
  startTrip,
} from "@/features/welcome/actions";
import { AlongStep } from "@/features/welcome/along-step";
import { YouStep } from "@/features/welcome/you-step";
import type { Person } from "@/lib/database.types";
import { routes, WELCOME_STEPS } from "@/lib/routes";

export const metadata: Metadata = { title: "Welcome" };

/**
 * The first-time steps: who you are, what usually comes along, where to
 * first. The household is there before the first of them and each saves as
 * it is left, so stopping halfway loses nothing.
 */
export default async function WelcomePage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string }>;
  searchParams: Promise<{ step?: string }>;
}) {
  const { spaceKey } = await params;
  const { step } = await searchParams;
  const [space, people, held] = await Promise.all([
    getSpace(spaceKey),
    listPeople(spaceKey),
    getMe(spaceKey),
  ]);
  // Alone in it, there is only one person this can be.
  const me = held ?? (people.length === 1 ? people[0] : null);
  if (!me) redirect(routes.space(spaceKey));

  return (
    <>
      <RememberSpace spaceKey={spaceKey} name={space.name} />
      {step === "along" ? (
        <Along spaceKey={spaceKey} me={me} />
      ) : step === "trip" ? (
        <NewTrip
          title="Where to first?"
          top={
            <SceneTop
              back={routes.welcome(spaceKey, "along")}
              at={3}
              of={WELCOME_STEPS.length}
              end={<Skip href={routes.space(spaceKey)} />}
            />
          }
          figure={figureOf(me.avatar)}
          onStart={startTrip.bind(null, spaceKey)}
        />
      ) : (
        <ScenePage scene="countryside">
          <SceneTop
            at={1}
            of={WELCOME_STEPS.length}
            end={<Skip href={routes.welcome(spaceKey, "along")} />}
          />
          <SceneTitle>This is you</SceneTitle>
          <YouStep
            name={me.name === NO_NAME ? null : me.name}
            avatar={me.avatar}
            onName={sayName.bind(null, spaceKey, me.id)}
            onTyped={keepName.bind(null, spaceKey, me.id)}
            onFigure={setAvatar.bind(null, spaceKey, me.id)}
          />
        </ScenePage>
      )}
    </>
  );
}

async function Along({ spaceKey, me }: { spaceKey: string; me: Person }) {
  const [bags, pets] = await Promise.all([
    listHouseholdBags(spaceKey),
    listPets(spaceKey),
  ]);
  return (
    <ScenePage scene="countryside">
      <SceneTop
        back={routes.welcome(spaceKey)}
        at={2}
        of={WELCOME_STEPS.length}
        end={<Skip href={routes.welcome(spaceKey, "trip")} />}
      />
      <SceneTitle>What usually comes along?</SceneTitle>
      <AlongStep
        bags={bags
          .filter((bag) => bag.person_id === me.id)
          .map((bag) => bag.kind as BagKind)}
        pets={pets.map(({ kind, name }) => ({ kind, name }))}
        onKeep={keepUsual.bind(null, spaceKey, me.id)}
      >
        <Stander
          looks={PLAIN_CLOTHES}
          figure={figureOf(me.avatar)}
          tall={336}
        />
      </AlongStep>
    </ScenePage>
  );
}

function Skip({ href }: { href: string }) {
  return (
    <Link href={href} className={SCENE_CORNER}>
      Skip
    </Link>
  );
}
