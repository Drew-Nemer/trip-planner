import type { StaticImageData } from "next/image";
import type { Scene } from "@/features/pictures/scenery";
import beachDesk from "./nights/beach-desk.webp";
import beachPhone from "./nights/beach-phone.webp";
import brownstonesDesk from "./nights/brownstones-desk.webp";
import brownstonesPhone from "./nights/brownstones-phone.webp";
import cityDesk from "./nights/city-desk.webp";
import cityPhone from "./nights/city-phone.webp";
import countrysideDesk from "./nights/countryside-desk.webp";
import countrysidePhone from "./nights/countryside-phone.webp";
import desertDesk from "./nights/desert-desk.webp";
import desertPhone from "./nights/desert-phone.webp";
import downtownDesk from "./nights/downtown-desk.webp";
import downtownPhone from "./nights/downtown-phone.webp";
import forestDesk from "./nights/forest-desk.webp";
import forestPhone from "./nights/forest-phone.webp";
import harborCityDesk from "./nights/harbor-city-desk.webp";
import harborCityPhone from "./nights/harbor-city-phone.webp";
import lakeDesk from "./nights/lake-desk.webp";
import lakePhone from "./nights/lake-phone.webp";
import mountainsDesk from "./nights/mountains-desk.webp";
import mountainsPhone from "./nights/mountains-phone.webp";
import oldTownDesk from "./nights/old-town-desk.webp";
import oldTownPhone from "./nights/old-town-phone.webp";
import snowyCityDesk from "./nights/snowy-city-desk.webp";
import snowyCityPhone from "./nights/snowy-city-phone.webp";
import snowyForestDesk from "./nights/snowy-forest-desk.webp";
import snowyForestPhone from "./nights/snowy-forest-phone.webp";
import snowyMountainsDesk from "./nights/snowy-mountains-desk.webp";
import snowyMountainsPhone from "./nights/snowy-mountains-phone.webp";

/**
 * A place at night, clear above its skyline and faded out along its foot, so
 * the land goes on in whatever color is under it.
 */
export type Night = {
  /** 390 wide. A city stands taller than open land. */
  phone: StaticImageData;
  /** 1280 wide. */
  desk: StaticImageData;
};

/**
 * Pick the night on the server and hand it on: a page then sends the names of
 * the pictures it shows, not of all of them.
 */
export const NIGHTS: Record<Scene, Night> = {
  beach: { phone: beachPhone, desk: beachDesk },
  brownstones: { phone: brownstonesPhone, desk: brownstonesDesk },
  city: { phone: cityPhone, desk: cityDesk },
  countryside: { phone: countrysidePhone, desk: countrysideDesk },
  desert: { phone: desertPhone, desk: desertDesk },
  downtown: { phone: downtownPhone, desk: downtownDesk },
  forest: { phone: forestPhone, desk: forestDesk },
  "harbor-city": { phone: harborCityPhone, desk: harborCityDesk },
  lake: { phone: lakePhone, desk: lakeDesk },
  mountains: { phone: mountainsPhone, desk: mountainsDesk },
  "old-town": { phone: oldTownPhone, desk: oldTownDesk },
  "snowy-city": { phone: snowyCityPhone, desk: snowyCityDesk },
  "snowy-forest": { phone: snowyForestPhone, desk: snowyForestDesk },
  "snowy-mountains": { phone: snowyMountainsPhone, desk: snowyMountainsDesk },
};
