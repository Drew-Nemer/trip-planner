import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { SignedOutNotice } from "@/features/accounts/sign-in-notice";
import styles from "@/features/accounts/start.module.css";
import { StartWays } from "@/features/accounts/start-ways";
import { type Look, lookFor } from "@/features/outfits/croquis/croquis";
import { CroquisFigure } from "@/features/outfits/croquis/croquis-figure";
import { SceneryPicture } from "@/features/pictures/scenery-picture";
import dog from "@/features/pictures/standing/dog.webp";
import suitcase from "@/features/pictures/standing/suitcase.webp";
import { figureOf } from "@/features/spaces/avatar";
import { APP_NAME } from "@/lib/app";

const wear = (...pieces: Parameters<typeof lookFor>[]): Look[] =>
  pieces.flatMap((piece) => lookFor(...piece) ?? []);

const HER_LOOK = wear(
  ["cream turtleneck", "top"],
  ["blue jeans", "bottom"],
  ["camel coat", "layer"],
  ["plaid scarf", "accessory"],
  ["tan ankle boots", "shoes"],
);
const HIS_LOOK = wear(
  ["navy sweater", "top"],
  ["grey trousers", "bottom"],
  ["white sneakers", "shoes"],
);
const HIM = figureOf({
  skin: "#a8693f",
  build: "straight",
  hair: { style: "short", color: "#1d1a19" },
});

export default function LandingPage() {
  return (
    <main className={styles.page}>
      <div className={styles.scenery} aria-hidden>
        <SceneryPicture scene="countryside" />
      </div>
      <p className="font-extrabold">{APP_NAME}</p>
      <h1 className={styles.title}>
        Plan the trip.
        <br />
        Skip the busywork.
      </h1>
      <div className={styles.ground} aria-hidden>
        <div className={styles.cast}>
          <span className={`${styles.one} ${styles.dog}`}>
            <Image src={dog} alt="" sizes="180px" draggable={false} />
          </span>
          <span className={`${styles.one} ${styles.person}`}>
            <CroquisFigure looks={HER_LOOK} label="" {...figureOf(null)} />
          </span>
          <span className={`${styles.one} ${styles.person} ${styles.him}`}>
            <CroquisFigure looks={HIS_LOOK} label="" {...HIM} />
          </span>
          <span className={`${styles.one} ${styles.suitcase}`}>
            <Image src={suitcase} alt="" sizes="180px" draggable={false} />
          </span>
        </div>
      </div>
      <div className={styles.choices}>
        <SignedOutNotice />
        {/* Who is signed in is only known once the page is asked for. */}
        <Suspense fallback={<div className="h-44" aria-hidden />}>
          <StartWays />
        </Suspense>
      </div>
      <footer className={styles.small}>
        <Link href="/about" className="min-h-11 content-center">
          About
        </Link>
        <Link href="/privacy" className="min-h-11 content-center">
          Privacy
        </Link>
      </footer>
    </main>
  );
}
