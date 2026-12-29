import type { Metadata } from "next";
import Link from "next/link";
import { readCredits } from "@/features/support/credits";
import {
  Out,
  ReadingPage,
  ReadingSection,
} from "@/features/support/reading-page";
import { APP_NAME } from "@/lib/app";

export const metadata: Metadata = { title: "About" };

const SOURCE = "https://github.com/Drew-Nemer/trip-planner";
const version = process.env.NEXT_PUBLIC_APP_VERSION ?? "";

export default function AboutPage() {
  const { credits, license } = readCredits();
  return (
    <ReadingPage
      title={`About ${APP_NAME}`}
      lead="Plans, outfits and packing for a trip, in one place that two people can share."
    >
      <ReadingSection title="Thanks to">
        <p>
          Weather by <Out href="https://open-meteo.com/">Open-Meteo</Out>.
          Places and road times from{" "}
          <Out href="https://www.openstreetmap.org/copyright">
            © OpenStreetMap contributors
          </Out>
          . The map is drawn by <Out href="https://maplibre.org/">MapLibre</Out>
          , with map data from{" "}
          <Out href="https://openfreemap.org">OpenFreeMap</Out> and{" "}
          <Out href="https://www.openmaptiles.org/">© OpenMapTiles</Out>. Icons
          by <Out href="https://lucide.dev/license">Lucide</Out>. Screenshots of
          bookings are read with{" "}
          <Out href="https://github.com/naptha/tesseract.js">Tesseract.js</Out>,
          under the Apache License 2.0.
        </p>
        <p>
          Some drawings and pieces of code come from other people’s open
          projects, used under the MIT License.
        </p>
        <details className="border-y border-border">
          <summary className="flex min-h-12 cursor-pointer items-center font-medium">
            Each project and its license
          </summary>
          <ul className="space-y-3 pb-4 text-sm">
            {credits.map(({ project, copyright, used }) => (
              <li key={project}>
                <p className="font-semibold">{project}</p>
                <p className="text-muted-foreground">
                  {copyright}. {used}.
                </p>
              </li>
            ))}
          </ul>
          <div className="space-y-3 pb-4 text-xs text-muted-foreground">
            {license.split("\n\n").map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </details>
      </ReadingSection>

      <ReadingSection title="More">
        <p>
          <Link href="/privacy" className="underline underline-offset-4">
            Privacy, in plain words
          </Link>
        </p>
        <p>
          <Out href={SOURCE}>The code on GitHub</Out>
        </p>
      </ReadingSection>

      <p className="text-sm text-muted-foreground">
        Version {version.slice(0, 7)}
      </p>
    </ReadingPage>
  );
}
