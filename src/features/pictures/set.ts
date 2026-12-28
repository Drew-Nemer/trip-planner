import type { StaticImageData } from "next/image";
import armchair from "./objects/armchair.webp";
import bag from "./objects/bag.webp";
import bed from "./objects/bed.webp";
import bus from "./objects/bus.webp";
import camera from "./objects/camera.webp";
import car from "./objects/car.webp";
import cloche from "./objects/cloche.webp";
import clock from "./objects/clock.webp";
import coffee from "./objects/coffee.webp";
import fire from "./objects/fire.webp";
import glass from "./objects/glass.webp";
import gondola from "./objects/gondola.webp";
import house from "./objects/house.webp";
import key from "./objects/key.webp";
import moon from "./objects/moon.webp";
import mountain from "./objects/mountain.webp";
import museum from "./objects/museum.webp";
import pancakes from "./objects/pancakes.webp";
import parasol from "./objects/parasol.webp";
import perfume from "./objects/perfume.webp";
import pin from "./objects/pin.webp";
import pines from "./objects/pines.webp";
import plane from "./objects/plane.webp";
import ship from "./objects/ship.webp";
import signpost from "./objects/signpost.webp";
import skis from "./objects/skis.webp";
import star from "./objects/star.webp";
import stones from "./objects/stones.webp";
import suitcase from "./objects/suitcase.webp";
import taxi from "./objects/taxi.webp";
import ticket from "./objects/ticket.webp";
import train from "./objects/train.webp";
import breakfastScene from "./scenes/breakfast.jpg";
import busScene from "./scenes/bus.jpg";
import dinnerScene from "./scenes/dinner.jpg";
import driveScene from "./scenes/drive.jpg";
import lunchScene from "./scenes/lunch.jpg";
import packingScene from "./scenes/packing.jpg";
import photoScene from "./scenes/photo.jpg";
import planeScene from "./scenes/plane.jpg";
import readyScene from "./scenes/ready.jpg";
import skiScene from "./scenes/ski.jpg";
import stayScene from "./scenes/stay.jpg";
import trainScene from "./scenes/train.jpg";
import type { PlanSubject } from "./subjects";

/*
 * The app's pictures, drawn for this app. They are imported, not linked from
 * the public folder, so each file's address changes when the file does and
 * the copy kept for reading with no signal has them too.
 */

type Set = Partial<Record<PlanSubject, StaticImageData>>;

/**
 * One object on a clear background for each kind of plan. Every widest
 * subject has one, so `pickPicture(planPictures(plan), OBJECTS)` always
 * finds something.
 */
export const OBJECTS = {
  travel: signpost,
  plane,
  train,
  bus,
  shuttle: bus,
  car,
  taxi,
  ferry: ship,
  gondola,
  stay: key,
  house,
  cabin: house,
  camping: pines,
  meal: cloche,
  breakfast: pancakes,
  coffee,
  dinner: glass,
  drinks: glass,
  outing: star,
  snow: mountain,
  ski: skis,
  snowboard: skis,
  spa: stones,
  museum,
  show: ticket,
  shopping: bag,
  tour: signpost,
  outdoors: pines,
  hike: mountain,
  water: parasol,
  fire,
  rest: armchair,
  wake: clock,
  sleep: moon,
  ready: perfume,
  suitcase,
  photo: camera,
  place: pin,
  hotel: bed,
} satisfies Set;

/**
 * A wide scene for the top of an opened plan. Only the kinds that have one
 * are listed: the rest stand their object on a plain landscape.
 */
export const SCENES: Set = {
  plane: planeScene,
  train: trainScene,
  bus: busScene,
  car: driveScene,
  stay: stayScene,
  meal: lunchScene,
  breakfast: breakfastScene,
  coffee: breakfastScene,
  dinner: dinnerScene,
  drinks: dinnerScene,
  ski: skiScene,
  ready: readyScene,
  wake: readyScene,
  suitcase: packingScene,
  photo: photoScene,
};
