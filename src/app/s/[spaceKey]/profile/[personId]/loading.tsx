import { PersonLayout } from "@/features/profile/person-layout";
import { ProfileStrip } from "@/features/profile/profile-strip";
import { OutlineMark } from "@/features/support/underway";

/** A person's screen while it loads: where they will stand. */
export default function Loading() {
  return (
    <>
      <OutlineMark />
      <PersonLayout strip={<ProfileStrip title="Profile" />} />
    </>
  );
}
