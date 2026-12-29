import type { StaticImageData } from "next/image";
import armchair from "./objects/armchair.webp";
import bag from "./objects/bag.webp";
import bed from "./objects/bed.webp";
import bike from "./objects/bike.webp";
import bus from "./objects/bus.webp";
import camera from "./objects/camera.webp";
import car from "./objects/car.webp";
import cloche from "./objects/cloche.webp";
import clock from "./objects/clock.webp";
import cocktail from "./objects/cocktail.webp";
import coffee from "./objects/coffee.webp";
import danceParty from "./objects/dance-party.webp";
import fire from "./objects/fire.webp";
import glass from "./objects/glass.webp";
import gondola from "./objects/gondola.webp";
import hotel from "./objects/hotel.webp";
import house from "./objects/house.webp";
import moon from "./objects/moon.webp";
import mountain from "./objects/mountain.webp";
import museum from "./objects/museum.webp";
import nightClub from "./objects/night-club.webp";
import pancakes from "./objects/pancakes.webp";
import parasol from "./objects/parasol.webp";
import park from "./objects/park.webp";
import patisserie from "./objects/patisserie.webp";
import perfume from "./objects/perfume.webp";
import pin from "./objects/pin.webp";
import pines from "./objects/pines.webp";
import plane from "./objects/plane.webp";
import restaurant from "./objects/restaurant.webp";
import ship from "./objects/ship.webp";
import signpost from "./objects/signpost.webp";
import skates from "./objects/skates.webp";
import skis from "./objects/skis.webp";
import stones from "./objects/stones.webp";
import suitcase from "./objects/suitcase.webp";
import taxi from "./objects/taxi.webp";
import ticket from "./objects/ticket.webp";
import train from "./objects/train.webp";
import beachScene from "./scenes/beach.jpg";
import bikeScene from "./scenes/bike.jpg";
import breakfastScene from "./scenes/breakfast.jpg";
import busScene from "./scenes/bus.jpg";
import cocktailScene from "./scenes/cocktail.jpg";
import coffeeScene from "./scenes/coffee.jpg";
import dancePartyScene from "./scenes/dance-party.jpg";
import dinnerScene from "./scenes/dinner.jpg";
import driveScene from "./scenes/drive.jpg";
import ferryScene from "./scenes/ferry.jpg";
import hotelScene from "./scenes/hotel.jpg";
import lunchScene from "./scenes/lunch.jpg";
import museumScene from "./scenes/museum.jpg";
import nightClubScene from "./scenes/night-club.jpg";
import packingScene from "./scenes/packing.jpg";
import parkScene from "./scenes/park.jpg";
import patisserieScene from "./scenes/patisserie.jpg";
import photoScene from "./scenes/photo.jpg";
import planeScene from "./scenes/plane.jpg";
import readyScene from "./scenes/ready.jpg";
import restaurantScene from "./scenes/restaurant.jpg";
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
  travel: car,
  plane,
  train,
  bus,
  shuttle: bus,
  car,
  taxi,
  ferry: ship,
  bike,
  gondola,
  stay: bed,
  hotel,
  inn: house,
  house,
  cabin: house,
  camping: pines,
  meal: cloche,
  breakfast: pancakes,
  coffee,
  patisserie,
  dinner: cloche,
  restaurant,
  drinks: glass,
  cocktails: cocktail,
  outing: ticket,
  snow: mountain,
  ski: skis,
  snowboard: skis,
  skate: skates,
  spa: stones,
  museum,
  show: ticket,
  dance: danceParty,
  nightclub: nightClub,
  shopping: bag,
  tour: signpost,
  outdoors: pines,
  park,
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
  ferry: ferryScene,
  bike: bikeScene,
  stay: stayScene,
  hotel: hotelScene,
  inn: stayScene,
  meal: lunchScene,
  breakfast: breakfastScene,
  coffee: coffeeScene,
  patisserie: patisserieScene,
  dinner: dinnerScene,
  restaurant: restaurantScene,
  drinks: dinnerScene,
  cocktails: cocktailScene,
  dance: dancePartyScene,
  nightclub: nightClubScene,
  museum: museumScene,
  beach: beachScene,
  park: parkScene,
  ski: skiScene,
  ready: readyScene,
  wake: readyScene,
  suitcase: packingScene,
  photo: photoScene,
};
