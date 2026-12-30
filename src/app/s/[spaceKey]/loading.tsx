import { type ComponentType, type ReactNode, Suspense } from "react";
import { ArrivingAt } from "@/features/support/arriving-at";
import {
  AnyPageShape,
  FrameShape,
  TripListShape,
} from "@/features/support/loading-shapes";
import CopiesLoading from "./copies/loading";
import NewTripLoading from "./new/loading";
import ProfileLoading from "./profile/loading";
import BoardLayout from "./t/[tripId]/(board)/layout";
import BoardLoading from "./t/[tripId]/(board)/loading";
import CalendarLayout from "./t/[tripId]/(calendar)/layout";
import CalendarLoading from "./t/[tripId]/(calendar)/loading";
import DaysLayout from "./t/[tripId]/(days)/layout";
import DaysLoading from "./t/[tripId]/(days)/loading";
import LeavingLayout from "./t/[tripId]/(leaving)/layout";
import LeavingLoading from "./t/[tripId]/(leaving)/loading";
import MapLayout from "./t/[tripId]/(map)/layout";
import MapLoading from "./t/[tripId]/(map)/loading";
import PackingLayout from "./t/[tripId]/(packing)/layout";
import PackingLoading from "./t/[tripId]/(packing)/loading";
import PetsLayout from "./t/[tripId]/(pets)/layout";
import PetsLoading from "./t/[tripId]/(pets)/loading";
import SummaryLayout from "./t/[tripId]/(summary)/layout";
import SummaryLoading from "./t/[tripId]/(summary)/loading";
import BookingsLoading from "./t/[tripId]/(tickets)/bookings/loading";
import TicketsLayout from "./t/[tripId]/(tickets)/layout";
import TodosLayout from "./t/[tripId]/(todos)/layout";
import TodosLoading from "./t/[tripId]/(todos)/loading";
import PagesLayout from "./t/[tripId]/(trip)/layout";
import PagesLoading from "./t/[tripId]/(trip)/loading";
import WardrobeLayout from "./t/[tripId]/(wardrobe)/layout";
import WardrobeLoading from "./t/[tripId]/(wardrobe)/loading";

/** A trip's page while it loads, with the bars around it. */
const inFrame = (
  Layout: ComponentType<{ children: ReactNode }>,
  Shape: ComponentType,
) => (
  <>
    <FrameShape />
    <Layout>
      <Shape />
    </Layout>
  </>
);

export default function Loading() {
  return (
    <Suspense fallback={<AnyPageShape />}>
      <ArrivingAt
        trips={
          <main className="relative flex min-h-dvh flex-1 flex-col">
            <header className="glass fixed inset-x-2.5 top-[calc(0.625rem+var(--safe-top))] z-20 flex min-h-14 items-center rounded-[1.25rem] py-1 pl-5 lg:inset-x-3 lg:top-[calc(0.75rem+var(--safe-top))] lg:min-h-15 lg:pl-7">
              <h1 className="font-display text-2xl leading-7 italic">
                <span className="max-[359px]:hidden">Your trips</span>
                <span className="min-[360px]:hidden">Trips</span>
              </h1>
            </header>
            <TripListShape />
          </main>
        }
        beside={{
          copies: <CopiesLoading />,
          new: <NewTripLoading />,
          profile: <ProfileLoading />,
        }}
        days={inFrame(DaysLayout, DaysLoading)}
        areas={{
          board: inFrame(BoardLayout, BoardLoading),
          bookings: inFrame(TicketsLayout, BookingsLoading),
          leaving: (
            <LeavingLayout>
              <LeavingLoading />
            </LeavingLayout>
          ),
          map: inFrame(MapLayout, MapLoading),
          outfits: inFrame(WardrobeLayout, WardrobeLoading),
          packing: inFrame(PackingLayout, PackingLoading),
          pets: inFrame(PetsLayout, PetsLoading),
          schedule: inFrame(CalendarLayout, CalendarLoading),
          summary: inFrame(SummaryLayout, SummaryLoading),
          todos: inFrame(TodosLayout, TodosLoading),
        }}
        pages={inFrame(PagesLayout, PagesLoading)}
      />
    </Suspense>
  );
}
