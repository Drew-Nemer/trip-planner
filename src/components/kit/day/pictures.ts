import beach from "./pictures/beach.jpg";
import bed from "./pictures/bed.jpg";
import boat from "./pictures/boat.jpg";
import breakfast from "./pictures/breakfast.jpg";
import bus from "./pictures/bus.jpg";
import cafe from "./pictures/cafe.jpg";
import cocoa from "./pictures/cocoa.jpg";
import dinner from "./pictures/dinner.jpg";
import drinks from "./pictures/drinks.jpg";
import drive from "./pictures/drive.jpg";
import fire from "./pictures/fire.jpg";
import flight from "./pictures/flight.jpg";
import gondola from "./pictures/gondola.jpg";
import inn from "./pictures/inn.jpg";
import key from "./pictures/key.jpg";
import lunch from "./pictures/lunch.jpg";
import museum from "./pictures/museum.jpg";
import outdoors from "./pictures/outdoors.jpg";
import pack from "./pictures/pack.jpg";
import photo from "./pictures/photo.jpg";
import ready from "./pictures/ready.jpg";
import rest from "./pictures/rest.jpg";
import shopping from "./pictures/shopping.jpg";
import show from "./pictures/show.jpg";
import ski from "./pictures/ski.jpg";
import spa from "./pictures/spa.jpg";
import suitcase from "./pictures/suitcase.png";
import taxi from "./pictures/taxi.jpg";
import train from "./pictures/train.jpg";
import walk from "./pictures/walk.jpg";

// Our own drawings. They are imported rather than put in `public/`, because
// the app keeps a copy of imported files for when there is no signal.

/** The small scenes for a stop's card. */
export const SCENES = {
  beach: beach.src,
  bed: bed.src,
  boat: boat.src,
  breakfast: breakfast.src,
  bus: bus.src,
  cafe: cafe.src,
  cocoa: cocoa.src,
  dinner: dinner.src,
  drinks: drinks.src,
  drive: drive.src,
  fire: fire.src,
  flight: flight.src,
  gondola: gondola.src,
  inn: inn.src,
  key: key.src,
  lunch: lunch.src,
  museum: museum.src,
  outdoors: outdoors.src,
  pack: pack.src,
  photo: photo.src,
  ready: ready.src,
  rest: rest.src,
  shopping: shopping.src,
  show: show.src,
  ski: ski.src,
  spa: spa.src,
  taxi: taxi.src,
  train: train.src,
  walk: walk.src,
} as const;

export const SUITCASE = suitcase.src;
