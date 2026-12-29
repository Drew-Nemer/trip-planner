import { PersonLayout } from "@/features/profile/person-layout";
import { ProfileStrip } from "@/features/profile/profile-strip";

/** A person's screen while it loads: where they will stand. */
export default function Loading() {
  return <PersonLayout strip={<ProfileStrip title="Profile" />} />;
}
