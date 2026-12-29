import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AboutPerson } from "@/features/profile/about-person";
import { renamePerson } from "@/features/profile/actions";
import { PersonLayout } from "@/features/profile/person-layout";
import { BackLink, ProfileStrip } from "@/features/profile/profile-strip";
import { setAvatar } from "@/features/spaces/actions";
import { FigurePicker } from "@/features/spaces/figure-picker";
import { getMe } from "@/features/spaces/me";
import { NameOnPlate } from "@/features/spaces/name-on-plate";
import { listPeople } from "@/features/spaces/queries";
import { routes } from "@/lib/routes";

export const metadata: Metadata = { title: "Profile" };

/**
 * How one person is drawn on every trip, and what they are called. All of it
 * saves by itself; the arrow leads back to the household.
 */
export default async function PersonPage({
  params,
  searchParams,
}: {
  params: Promise<{ spaceKey: string; personId: string }>;
  searchParams: Promise<{ trip?: string }>;
}) {
  const { spaceKey, personId } = await params;
  const { trip: tripId } = await searchParams;
  const [people, me] = await Promise.all([
    listPeople(spaceKey),
    getMe(spaceKey),
  ]);
  const profile = routes.profile(spaceKey, { tripId });
  const person = people.find(({ id }) => id === personId);
  // Just taken out, here or on another phone.
  if (!person) redirect(profile);
  const isMe = person.id === me?.id;

  return (
    <PersonLayout
      strip={
        <ProfileStrip
          back={<BackLink href={profile} label="Back to the household" />}
          title={isMe ? "This is you" : `This is ${person.name}`}
        />
      }
    >
      <FigurePicker
        name={person.name}
        avatar={person.avatar}
        onChange={setAvatar.bind(null, spaceKey, person.id)}
        className="relative"
        plate={
          <NameOnPlate
            value={person.name}
            onSave={renamePerson.bind(null, spaceKey, person.id)}
          />
        }
        foot={
          <div className="mt-1.5 border-t border-border">
            <AboutPerson
              spaceKey={spaceKey}
              person={person}
              isMe={isMe}
              isAlone={people.length === 1}
            />
          </div>
        }
      />
    </PersonLayout>
  );
}
