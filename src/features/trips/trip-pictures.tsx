import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import { fitName } from "@/components/kit/day/fit";
import { OpenTrip } from "@/features/navigation/trip-place";
import { OutfitFigure } from "@/features/outfits/outfit-figure";
import { BUILDINGS } from "@/features/pictures/building-files";
import { sceneFiles, scenePostcard } from "@/features/pictures/scene-files";
import type { Scene } from "@/features/pictures/scenery";
import { routes } from "@/lib/routes";
import type { PastTrip, TripScene } from "./scenes";
import { SidewaysRow } from "./sideways-row";
import { ToPack, TripWhen } from "./trip-facts";
import { HoldTrip } from "./trip-hold";
import styles from "./trip-pictures.module.css";

/** As many people as fit beside the words. */
const PEOPLE = 3;

const howLong = (name: string) =>
  name.length > 34 ? "very" : name.length > 20 ? "" : undefined;

/**
 * The part of a scene that suits the piece: the wide picture for a piece as
 * wide as a phone, and for the large first one; the tall one for the narrow
 * columns of a wide screen.
 */
function Backdrop({ scene, first }: { scene: Scene; first: boolean }) {
  const { phone, computer } = sceneFiles(scene);
  return (
    <picture>
      {!first && <source media="(min-width: 64rem)" srcSet={phone} />}
      <img
        src={computer}
        alt=""
        aria-hidden
        draggable={false}
        fetchPriority={first ? "high" : undefined}
        className="pointer-events-none absolute inset-0 size-full object-cover object-[60%_60%] select-none"
      />
    </picture>
  );
}

/** One coming trip: its scenery, and who is going in what they wear first. */
function TripPiece({
  spaceKey,
  trip,
  first,
  today,
}: {
  spaceKey: string;
  trip: TripScene;
  first: boolean;
  today: string | null;
}) {
  const stay = first && trip.stay ? BUILDINGS[trip.stay] : null;
  const going = trip.going.slice(0, first ? PEOPLE : PEOPLE - 1);
  const wide = going.length * 0.315 - 0.04 + (stay ? 0.33 : 0);
  return (
    <HoldTrip spaceKey={spaceKey} trip={trip} className={styles.trip}>
      <Backdrop scene={trip.scene} first={first} />
      <div className={styles.veil} aria-hidden />
      <div
        className={styles.group}
        style={{ "--wide": wide } as CSSProperties}
        aria-hidden
      >
        {stay && (
          <Image
            src={trip.scene.startsWith("snowy") ? stay.snow : stay.day}
            alt=""
            draggable={false}
            sizes="16rem"
            className={styles.stay}
          />
        )}
        {going.map((goer) => (
          <div key={goer.id} className={styles.goer}>
            <span className={styles.shadow} />
            <OutfitFigure
              pieces={goer.pieces}
              styling={goer.styling}
              figure={goer.figure}
              label=""
            />
          </div>
        ))}
      </div>
      <OpenTrip
        spaceKey={spaceKey}
        trip={trip}
        className="absolute inset-0 rounded-[inherit] outline-offset-[-0.4rem]"
        draggable={false}
        aria-label={`Open ${trip.name}`}
      />
      <div className={styles.words}>
        <h2
          className={`as-typed line-clamp-3 font-display text-2xl italic ${styles.name}`}
          style={fitName(trip.name)}
          data-long={howLong(trip.name)}
        >
          {trip.name}
        </h2>
        <p className="mt-0.5 text-[15px] font-semibold lg:text-base">
          <TripWhen trip={trip} today={today} />
        </p>
        <ToPack trip={trip} left={trip.left} today={today}>
          <Link
            href={routes.packing(spaceKey, trip.id)}
            className="press pointer-events-auto relative mt-2.5 inline-flex min-h-8 items-center rounded-md bg-destructive lg:mt-3.5 px-3.5 text-[15px] font-bold text-white after:absolute after:-inset-1.5"
          >
            {trip.left} to pack
          </Link>
        </ToPack>
      </div>
    </HoldTrip>
  );
}

/** The trips that are over: a small picture of each place. */
function BeenThere({
  spaceKey,
  trips,
}: {
  spaceKey: string;
  trips: PastTrip[];
}) {
  return (
    <section className={styles.past} aria-labelledby="been-there">
      <h2 id="been-there" className="px-5 text-[15px] font-bold lg:px-7">
        Been there
      </h2>
      <ul className={styles.places}>
        {trips.map((trip) => (
          <li key={trip.id}>
            <HoldTrip spaceKey={spaceKey} trip={trip}>
              <OpenTrip
                spaceKey={spaceKey}
                trip={trip}
                draggable={false}
                className="press block rounded-xl"
              >
                {/* biome-ignore lint/performance/noImgElement: a small picture, already the size it is shown at */}
                <img
                  src={scenePostcard(trip.scene)}
                  alt=""
                  loading="lazy"
                  draggable={false}
                  className="h-14 w-full rounded-xl object-cover object-[50%_70%] lg:h-20"
                />
                <span className="as-typed mt-1.5 line-clamp-2 text-[13px] leading-4.5 font-semibold">
                  {trip.name}, {trip.end_date.slice(0, 4)}
                </span>
              </OpenTrip>
            </HoldTrip>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * Your trips, each a picture of where it goes. The next one is the largest,
 * so opening the app on the way out of the door takes one tap. All a trip
 * says is its name, when it is, and from a week before what is still to pack.
 */
export function TripPictures({
  spaceKey,
  coming,
  past,
  today,
}: {
  spaceKey: string;
  coming: TripScene[];
  past: PastTrip[];
  today: string | null;
}) {
  return (
    <SidewaysRow className={styles.trips}>
      {coming.map((trip, place) => (
        <TripPiece
          key={trip.id}
          spaceKey={spaceKey}
          trip={trip}
          first={place === 0}
          today={today}
        />
      ))}
      {past.length > 0 && <BeenThere spaceKey={spaceKey} trips={past} />}
    </SidewaysRow>
  );
}
