import beach from "./pictures/beach.jpg";
import bed from "./pictures/bed.jpg";
import bike from "./pictures/bike.jpg";
import boat from "./pictures/boat.jpg";
import breakfast from "./pictures/breakfast.jpg";
import bus from "./pictures/bus.jpg";
import cocktail from "./pictures/cocktail.jpg";
import coffee from "./pictures/coffee.jpg";
import danceParty from "./pictures/dance-party.jpg";
import dinner from "./pictures/dinner.jpg";
import drinks from "./pictures/drinks.jpg";
import drive from "./pictures/drive.jpg";
import fire from "./pictures/fire.jpg";
import gondola from "./pictures/gondola.jpg";
import hotel from "./pictures/hotel.jpg";
import inn from "./pictures/inn.jpg";
import innGreen from "./pictures/inn-green.jpg";
import key from "./pictures/key.jpg";
import lunch from "./pictures/lunch.jpg";
import museum from "./pictures/museum.jpg";
import nightClub from "./pictures/night-club.jpg";
import outdoors from "./pictures/outdoors.jpg";
import packing from "./pictures/packing.jpg";
import park from "./pictures/park.jpg";
import patisserie from "./pictures/patisserie.jpg";
import photo from "./pictures/photo.jpg";
import photoGreen from "./pictures/photo-green.jpg";
import plane from "./pictures/plane.jpg";
import purse from "./pictures/purse.png";
import ready from "./pictures/ready.jpg";
import rest from "./pictures/rest.jpg";
import restaurant from "./pictures/restaurant.jpg";
import shopping from "./pictures/shopping.jpg";
import show from "./pictures/show.jpg";
import skate from "./pictures/skate.jpg";
import skateGreen from "./pictures/skate-green.jpg";
import ski from "./pictures/ski.jpg";
import spa from "./pictures/spa.jpg";
import stay from "./pictures/stay.jpg";
import stayGreen from "./pictures/stay-green.jpg";
import suitcase from "./pictures/suitcase.png";
import taxi from "./pictures/taxi.jpg";
import tote from "./pictures/tote.png";
import train from "./pictures/train.jpg";
import walk from "./pictures/walk.jpg";

// Our own drawings. They are imported rather than put in `public/`, because
// the app keeps a copy of imported files for when there is no signal.

/** The small scenes for a stop's card. A plan with none shows its icon. */
export const SCENES = {
  beach: beach.src,
  bed: bed.src,
  bike: bike.src,
  boat: boat.src,
  breakfast: breakfast.src,
  bus: bus.src,
  cocktail: cocktail.src,
  coffee: coffee.src,
  danceParty: danceParty.src,
  dinner: dinner.src,
  drinks: drinks.src,
  drive: drive.src,
  fire: fire.src,
  gondola: gondola.src,
  hotel: hotel.src,
  inn: inn.src,
  innGreen: innGreen.src,
  key: key.src,
  lunch: lunch.src,
  museum: museum.src,
  nightClub: nightClub.src,
  outdoors: outdoors.src,
  packing: packing.src,
  park: park.src,
  patisserie: patisserie.src,
  photo: photo.src,
  photoGreen: photoGreen.src,
  plane: plane.src,
  ready: ready.src,
  rest: rest.src,
  restaurant: restaurant.src,
  shopping: shopping.src,
  show: show.src,
  skate: skate.src,
  skateGreen: skateGreen.src,
  ski: ski.src,
  spa: spa.src,
  stay: stay.src,
  stayGreen: stayGreen.src,
  taxi: taxi.src,
  train: train.src,
  walk: walk.src,
} as const;

/** The bags that can stand in a scene. */
export const BAGS = {
  suitcase,
  tote,
  purse,
} as const;
