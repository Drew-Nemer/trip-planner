import { ProfileLayout } from "@/features/profile/profile-layout";
import { ProfileStrip } from "@/features/profile/profile-strip";
import { OutlineMark } from "@/features/support/underway";

/** The profile while it loads: the same places, still empty. */
export default function Loading() {
  return (
    <ProfileLayout
      strip={<ProfileStrip title="Profile" />}
      people={
        <div className="h-[calc(36dvh+2.25rem)] sm:h-[calc(46dvh+2.25rem)] lg:h-dvh" />
      }
    >
      <OutlineMark />
      <div className="animate-pulse space-y-5 py-5">
        {["bags", "pets"].map((part) => (
          <div key={part} className="flex gap-4">
            <span className="size-20 rounded-2xl bg-line" />
            <span className="size-20 rounded-2xl bg-line/70" />
          </div>
        ))}
        <div className="h-4 w-2/5 rounded bg-line" />
        <div className="h-4 w-1/3 rounded bg-line/70" />
      </div>
    </ProfileLayout>
  );
}
