import type { StaticImageData } from "next/image";
import airport from "./buildings/airport.webp";
import airportLights from "./buildings/airport-lights.webp";
import airportSnow from "./buildings/airport-snow.webp";
import bar from "./buildings/bar.webp";
import barLights from "./buildings/bar-lights.webp";
import barSnow from "./buildings/bar-snow.webp";
import beach from "./buildings/beach.webp";
import beachLights from "./buildings/beach-lights.webp";
import beachSnow from "./buildings/beach-snow.webp";
import busStop from "./buildings/bus-stop.webp";
import busStopLights from "./buildings/bus-stop-lights.webp";
import busStopSnow from "./buildings/bus-stop-snow.webp";
import cafe from "./buildings/cafe.webp";
import cafeLights from "./buildings/cafe-lights.webp";
import cafeSnow from "./buildings/cafe-snow.webp";
import danceHall from "./buildings/dance-hall.webp";
import danceHallLights from "./buildings/dance-hall-lights.webp";
import danceHallSnow from "./buildings/dance-hall-snow.webp";
import garage from "./buildings/garage.webp";
import garageLights from "./buildings/garage-lights.webp";
import garageSnow from "./buildings/garage-snow.webp";
import hotel from "./buildings/hotel.webp";
import hotelLights from "./buildings/hotel-lights.webp";
import hotelSnow from "./buildings/hotel-snow.webp";
import house from "./buildings/house.webp";
import houseLights from "./buildings/house-lights.webp";
import houseSnow from "./buildings/house-snow.webp";
import lodge from "./buildings/lodge.webp";
import lodgeLights from "./buildings/lodge-lights.webp";
import lodgeSnow from "./buildings/lodge-snow.webp";
import museum from "./buildings/museum.webp";
import museumLights from "./buildings/museum-lights.webp";
import museumSnow from "./buildings/museum-snow.webp";
import nightClub from "./buildings/night-club.webp";
import nightClubLights from "./buildings/night-club-lights.webp";
import nightClubSnow from "./buildings/night-club-snow.webp";
import park from "./buildings/park.webp";
import parkLights from "./buildings/park-lights.webp";
import parkSnow from "./buildings/park-snow.webp";
import patisserie from "./buildings/patisserie.webp";
import patisserieLights from "./buildings/patisserie-lights.webp";
import patisserieSnow from "./buildings/patisserie-snow.webp";
import pier from "./buildings/pier.webp";
import pierLights from "./buildings/pier-lights.webp";
import pierSnow from "./buildings/pier-snow.webp";
import restaurant from "./buildings/restaurant.webp";
import restaurantLights from "./buildings/restaurant-lights.webp";
import restaurantSnow from "./buildings/restaurant-snow.webp";
import rink from "./buildings/rink.webp";
import rinkLights from "./buildings/rink-lights.webp";
import rinkSnow from "./buildings/rink-snow.webp";
import shop from "./buildings/shop.webp";
import shopLights from "./buildings/shop-lights.webp";
import shopSnow from "./buildings/shop-snow.webp";
import ski from "./buildings/ski.webp";
import skiLights from "./buildings/ski-lights.webp";
import skiSnow from "./buildings/ski-snow.webp";
import spa from "./buildings/spa.webp";
import spaLights from "./buildings/spa-lights.webp";
import spaSnow from "./buildings/spa-snow.webp";
import station from "./buildings/station.webp";
import stationLights from "./buildings/station-lights.webp";
import stationSnow from "./buildings/station-snow.webp";
import theater from "./buildings/theater.webp";
import theaterLights from "./buildings/theater-lights.webp";
import theaterSnow from "./buildings/theater-snow.webp";
import trail from "./buildings/trail.webp";
import trailLights from "./buildings/trail-lights.webp";
import trailSnow from "./buildings/trail-snow.webp";
import viewpoint from "./buildings/viewpoint.webp";
import viewpointLights from "./buildings/viewpoint-lights.webp";
import viewpointSnow from "./buildings/viewpoint-snow.webp";

/*
 * The places on the path, drawn for this app as small buildings with a front
 * door. A building's three pictures are cut alike, so they lie exactly on top
 * of each other. All are drawn to one scale: multiply every width by the same
 * number and the doors stay equal, with the hotel taller than the cafe.
 */

export type BuildingPicture = {
  /** By day. */
  day: StaticImageData;
  /** With snow on the roof, for snowy scenery. */
  snow: StaticImageData;
  /** Only the glowing windows, to lay over `day` or `snow` in the evening. */
  lights: StaticImageData;
  /** Where a path meets the front step, as a share of the picture. */
  door: { x: number; y: number };
};

export const BUILDINGS = {
  airport: {
    day: airport,
    snow: airportSnow,
    lights: airportLights,
    door: { x: 0.299, y: 0.976 },
  },
  bar: {
    day: bar,
    snow: barSnow,
    lights: barLights,
    door: { x: 0.299, y: 0.977 },
  },
  beach: {
    day: beach,
    snow: beachSnow,
    lights: beachLights,
    door: { x: 0.298, y: 0.966 },
  },
  "bus-stop": {
    day: busStop,
    snow: busStopSnow,
    lights: busStopLights,
    door: { x: 0.299, y: 0.972 },
  },
  cafe: {
    day: cafe,
    snow: cafeSnow,
    lights: cafeLights,
    door: { x: 0.313, y: 0.974 },
  },
  "dance-hall": {
    day: danceHall,
    snow: danceHallSnow,
    lights: danceHallLights,
    door: { x: 0.303, y: 0.975 },
  },
  garage: {
    day: garage,
    snow: garageSnow,
    lights: garageLights,
    door: { x: 0.313, y: 0.972 },
  },
  hotel: {
    day: hotel,
    snow: hotelSnow,
    lights: hotelLights,
    door: { x: 0.299, y: 0.978 },
  },
  house: {
    day: house,
    snow: houseSnow,
    lights: houseLights,
    door: { x: 0.309, y: 0.974 },
  },
  lodge: {
    day: lodge,
    snow: lodgeSnow,
    lights: lodgeLights,
    door: { x: 0.313, y: 0.973 },
  },
  museum: {
    day: museum,
    snow: museumSnow,
    lights: museumLights,
    door: { x: 0.3, y: 0.974 },
  },
  "night-club": {
    day: nightClub,
    snow: nightClubSnow,
    lights: nightClubLights,
    door: { x: 0.299, y: 0.966 },
  },
  park: {
    day: park,
    snow: parkSnow,
    lights: parkLights,
    door: { x: 0.274, y: 0.975 },
  },
  patisserie: {
    day: patisserie,
    snow: patisserieSnow,
    lights: patisserieLights,
    door: { x: 0.3, y: 0.976 },
  },
  pier: {
    day: pier,
    snow: pierSnow,
    lights: pierLights,
    door: { x: 0.299, y: 0.972 },
  },
  restaurant: {
    day: restaurant,
    snow: restaurantSnow,
    lights: restaurantLights,
    door: { x: 0.338, y: 0.975 },
  },
  rink: {
    day: rink,
    snow: rinkSnow,
    lights: rinkLights,
    door: { x: 0.299, y: 0.974 },
  },
  shop: {
    day: shop,
    snow: shopSnow,
    lights: shopLights,
    door: { x: 0.334, y: 0.976 },
  },
  ski: {
    day: ski,
    snow: skiSnow,
    lights: skiLights,
    door: { x: 0.324, y: 0.974 },
  },
  spa: {
    day: spa,
    snow: spaSnow,
    lights: spaLights,
    door: { x: 0.316, y: 0.973 },
  },
  station: {
    day: station,
    snow: stationSnow,
    lights: stationLights,
    door: { x: 0.295, y: 0.969 },
  },
  theater: {
    day: theater,
    snow: theaterSnow,
    lights: theaterLights,
    door: { x: 0.299, y: 0.973 },
  },
  trail: {
    day: trail,
    snow: trailSnow,
    lights: trailLights,
    door: { x: 0.303, y: 0.973 },
  },
  viewpoint: {
    day: viewpoint,
    snow: viewpointSnow,
    lights: viewpointLights,
    door: { x: 0.297, y: 0.973 },
  },
} satisfies Record<string, BuildingPicture>;

export type BuildingName = keyof typeof BUILDINGS;
