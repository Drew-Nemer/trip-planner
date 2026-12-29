import { frost } from "@/components/kit/day";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import { OutlineMark } from "@/features/support/underway";

/** The page's outline: its title on the sky, and the two panels under it. */
export default function Loading() {
  return (
    <main className="mx-auto w-full max-w-2xl flex-1 px-4 pt-[calc(0.75rem+var(--safe-top))] pb-16">
      <OutlineMark />
      <SceneryPicture
        scene="mountains"
        className="fixed inset-0 -z-1 h-lvh w-full"
      />
      <h1 className="title-page mt-13 text-[2.125rem]/[2.375rem]">
        Deleted trips
      </h1>
      <div className={`${frost("open")} mt-12 h-20 rounded-3xl`} />
      <div className={`${frost("open")} mt-4 h-72 rounded-3xl`} />
    </main>
  );
}
