import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { RememberSpace } from "@/components/resume-link";
import type { BagKind } from "@/features/packing/bags";
import { listHouseholdBags } from "@/features/packing/queries";
import { listPets } from "@/features/pets/queries";
import { setAvatar } from "@/features/spaces/actions";
import { getMe } from "@/features/spaces/me";
import { NO_NAME } from "@/features/spaces/names";
import { listPeople } from "@/features/spaces/queries";
import { keepUsual, sayName, startFirstTrip } from "@/features/welcome/actions";
import { AlongStep } from "@/features/welcome/along-step";
import { StepFrame } from "@/features/welcome/step-frame";
import { TripStep } from "@/features/welcome/trip-step";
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
  const [people, held] = await Promise.all([
    listPeople(spaceKey),
    getMe(spaceKey),
  ]);
  // Alone in it, there is only one person this can be.
  const me = held ?? (people.length === 1 ? people[0] : null);
  if (!me) redirect(routes.space(spaceKey));

  return (
    <>
      <RememberSpace spaceKey={spaceKey} />
      {step === "along" ? (
        <Along spaceKey={spaceKey} me={me} />
      ) : step === "trip" ? (
        <StepFrame
          at={3}
          of={WELCOME_STEPS.length}
          title="Where to first?"
          about="A place and rough dates are enough to start. Both can change."
          back={routes.welcome(spaceKey, "along")}
          skip={routes.space(spaceKey)}
        >
          <TripStep onStart={startFirstTrip.bind(null, spaceKey)} />
        </StepFrame>
      ) : (
        <StepFrame
          at={1}
          of={WELCOME_STEPS.length}
          title="This is you"
          about="Your outfits go on this figure. Change it any time in Profile."
          skip={routes.welcome(spaceKey, "along")}
        >
          <YouStep
            name={me.name === NO_NAME ? null : me.name}
            avatar={me.avatar}
            onName={sayName.bind(null, spaceKey, me.id)}
            onFigure={setAvatar.bind(null, spaceKey, me.id)}
          />
        </StepFrame>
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
    <StepFrame
      at={2}
      of={WELCOME_STEPS.length}
      title="What usually comes along?"
      about="Tap what you bring on most trips. It’s ready for every one after."
      back={routes.welcome(spaceKey)}
      skip={routes.welcome(spaceKey, "trip")}
    >
      <AlongStep
        bags={bags
          .filter((bag) => bag.person_id === me.id)
          .map((bag) => bag.kind as BagKind)}
        pets={pets.map((pet) => pet.kind)}
        onKeep={keepUsual.bind(null, spaceKey, me.id)}
      />
    </StepFrame>
  );
}
