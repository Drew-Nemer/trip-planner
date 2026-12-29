import { Suspense } from "react";
import { ArrivingAt } from "@/features/support/arriving-at";
import { FrameShape, TripListShape } from "@/features/support/loading-shapes";
import { OutlineMark } from "@/features/support/underway";
import BoardLayout from "./t/[tripId]/(board)/layout";
import BoardLoading from "./t/[tripId]/(board)/loading";
import DaysLayout from "./t/[tripId]/(days)/layout";
import DaysLoading from "./t/[tripId]/(days)/loading";
import PackingLayout from "./t/[tripId]/(packing)/layout";
import PackingLoading from "./t/[tripId]/(packing)/loading";
import PagesLayout from "./t/[tripId]/(trip)/layout";
import PagesLoading from "./t/[tripId]/(trip)/loading";
import WardrobeLayout from "./t/[tripId]/(wardrobe)/layout";
import WardrobeLoading from "./t/[tripId]/(wardrobe)/loading";

/** Until the address is known: a bar, which every page has. */
const AnyPage = () => (
  <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))]">
    <OutlineMark />
    <div className="glass -mx-2.5 h-14 rounded-[1.25rem]" />
  </main>
);

export default function Loading() {
  return (
    <Suspense fallback={<AnyPage />}>
      <ArrivingAt
        trips={
          <main className="mx-auto w-full max-w-2xl flex-1 px-5 pt-[calc(0.625rem+var(--safe-top))]">
            <header className="glass -mx-2.5 mb-5 flex min-h-14 items-center rounded-[1.25rem] px-4">
              <h1 className="font-display text-2xl leading-7">Your trips</h1>
            </header>
            <TripListShape />
          </main>
        }
        outfits={
          <>
            <FrameShape />
            <WardrobeLayout>
              <WardrobeLoading />
            </WardrobeLayout>
          </>
        }
        packing={
          <>
            <FrameShape />
            <PackingLayout>
              <PackingLoading />
            </PackingLayout>
          </>
        }
        board={
          <>
            <FrameShape />
            <BoardLayout>
              <BoardLoading />
            </BoardLayout>
          </>
        }
        days={
          <>
            <FrameShape />
            <DaysLayout>
              <DaysLoading />
            </DaysLayout>
          </>
        }
        pages={
          <>
            <FrameShape />
            <PagesLayout>
              <PagesLoading />
            </PagesLayout>
          </>
        }
      />
    </Suspense>
  );
}
