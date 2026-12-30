import type { Metadata } from "next";
import Link from "next/link";
import { gmailClient } from "@/features/gmail/google";
import { MOST_EMAILS } from "@/features/gmail/search";
import {
  Out,
  ReadingPage,
  ReadingSection,
} from "@/features/support/reading-page";
import { makerOf, tellingModel } from "@/features/telling/by-model";
import { APP_NAME } from "@/lib/app";

export const metadata: Metadata = { title: "Privacy" };

/**
 * Says what the code does, not what a lawyer would like it to say. Whoever
 * changes what is stored, shown or sent somewhere changes this page too.
 */
export default function PrivacyPage() {
  const model = tellingModel();
  return (
    <ReadingPage
      title="Privacy"
      lead="What is kept, who can see it, and how to have it removed."
    >
      <ReadingSection title="What is kept">
        <p>
          What you type: trips, plans, outfits, packing lists, to-dos, pets, and
          the names and figures of the people coming along. It is stored in a
          database run by Supabase, and the app itself runs on Vercel.
        </p>
        <p>
          On the days you open the app, and just before a trip is deleted, a
          copy of everything except pictures is kept for 30 days, so a trip can
          come back. Anyone with your private link can open and download these
          copies.
        </p>
        <p>
          There are no ads, and nothing is sold. How you use the app is not
          recorded, unless you are one of its testers.
        </p>
      </ReadingSection>

      <ReadingSection title="Who can see it">
        <p>
          Anyone who has your private link can see and change everything in your
          household. Treat the link like a house key, and send it only to people
          who are coming along.
        </p>
      </ReadingSection>

      <ReadingSection title="If you sign in with Google">
        <p>
          Google gives the app your name, your email address and the address of
          your profile picture, and they are kept with your account. The app
          uses your first name. Your email address is shown to everyone in a
          household you save to your account. The picture is not used.
        </p>
        <p>Signing in is optional. The private link works without it.</p>
      </ReadingSection>

      {gmailClient() && (
        <ReadingSection title="If you check your Gmail for bookings">
          <p>
            The app reads your mail only when you tap the button, and it can’t
            send, change or delete anything. It searches the past year for
            booking emails and opens at most {MOST_EMAILS}. No email is kept.
            Only the plans you choose to add are saved.
          </p>
        </ReadingSection>
      )}

      <ReadingSection title="What is sent to other services">
        <p>
          To look up the weather and travel times, the names and positions of
          the places in your plan, and of your home if you add it, go to{" "}
          <Out href="https://open-meteo.com/en/terms">Open-Meteo</Out> and{" "}
          <Out href="https://osmfoundation.org/wiki/Privacy_Policy">
            OpenStreetMap
          </Out>
          . While you type a plan, the name of its place, or what kind of place
          it needs, and roughly the area you stay in go to{" "}
          <Out href="https://photon.komoot.io/">Photon</Out>, a map search. Your
          name, your link and your email address never do. Google Maps opens
          only when you tap a map or directions.
        </p>
      </ReadingSection>

      <ReadingSection title="If you turn on location">
        <p>
          It is off until you turn it on, and it is used only while the app is
          open. Your phone compares where it is with the places in your plans,
          so it can mark that you checked in or arrived, and say when to leave.
          Where you are is never saved and never leaves your phone.
        </p>
        <p>
          Only the check-in or arrival itself is kept with the trip, as if you
          had tapped it, so everyone who shares the trip can see it. You can
          turn location off under Settings on your profile.
        </p>
        <p>
          When you open the map of a trip, your device asks{" "}
          <Out href="https://openfreemap.org">OpenFreeMap</Out> for the piece of
          the world you are looking at. It learns which area that is, and not
          your plans or your name.
        </p>
      </ReadingSection>

      {model && (
        <ReadingSection title="If you tell it your plans in your own words">
          <p>
            When you tell the app several things at once and tap Next, your
            words go to an AI model, which sorts them into a list for you to
            check. The model is {makerOf(model)}, run by a company called Wafer
            and reached through Vercel. Vercel says that none of it is kept or
            used to train AI.
          </p>
          <p>
            What goes along: your words, the days of your trip, and the names,
            days and times of its plans, so it knows which dinner you mean. Your
            packing list, your link, addresses and booking numbers don’t go,
            unless they are in your words or in a plan’s name. When the model
            can’t be reached, the app reads your words by itself.
          </p>
        </ReadingSection>
      )}

      <ReadingSection title="If you test the app">
        <p>
          A few people agreed to help make {APP_NAME} better. For them, and
          nobody else, the app keeps which screens they open, which buttons they
          tap, how fast, and when they turn back. It never keeps what they type,
          the names of plans, people or things, or where they are.
        </p>
        <p>
          The person who gave you {APP_NAME} reads it. Your private link doesn’t
          open it, and no other company gets it. Each day’s record is deleted
          after 30 days. If you are a tester, your profile says so under
          Settings, where you can turn it off and delete what was kept.
        </p>
      </ReadingSection>

      <ReadingSection title="If you add a screenshot of a booking">
        <p>
          Your phone reads the picture itself. The picture isn’t sent anywhere
          and isn’t kept. Only the plan it finds is saved, once you add it.
        </p>
      </ReadingSection>

      <ReadingSection title="What stays on your phone">
        <p>
          A copy of your trips, so they open with no signal, the ticks you make
          for packing and checking out until the app has them, what you were
          typing and hadn’t saved yet, and a few small notes, such as which
          trips you opened last and whether location is on. Signing out clears
          them from this phone, and so does clearing this website’s data in your
          browser. Your trips are not deleted by that.
        </p>
      </ReadingSection>

      <ReadingSection title="Having it removed">
        <p>
          Deleting a trip deletes it for everyone who shares it. It stays in the
          copies for up to 30 days, and longer if nobody opens the app. To have
          copies, a whole household or an account removed, ask the person who
          gave you {APP_NAME}.
        </p>
      </ReadingSection>

      <p className="text-sm text-muted-foreground">
        Last changed December 30, 2026.{" "}
        <Link href="/about" className="underline underline-offset-4">
          About {APP_NAME}
        </Link>
      </p>
    </ReadingPage>
  );
}
