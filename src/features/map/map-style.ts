/**
 * How the map behind the route looks: our own drawing of OpenStreetMap's
 * data, in the paper colours of the path. It is quiet on purpose, since the
 * pins and the route are what the map is about.
 *
 * The data is that of OpenFreeMap, in the OpenMapTiles layout:
 * https://openfreemap.org, https://openmaptiles.org/schema/
 */
import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
  StyleSpecification,
} from "maplibre-gl";

const HOST = "https://tiles.openfreemap.org";

export const PAPER = "#f3efe7";
const WATER = "#cfe0ea";
const LABEL = "#6b6557";
const HALO = "#fbf8f2";

/** Grows with the map: `[zoom, size]`, with even steps in between. */
const growing = (...stops: [number, number][]): ExpressionSpecification => [
  "interpolate",
  ["exponential", 1.5],
  ["zoom"],
  ...(stops.flat() as [number, number]),
];

const oneOf = (key: string, ...values: string[]): FilterSpecification => [
  "in",
  ["get", key],
  ["literal", values],
];

const NAME: ExpressionSpecification = [
  "coalesce",
  ["get", "name_en"],
  ["get", "name"],
];

const from = (layer: string) => ({
  source: "world",
  "source-layer": layer,
});

function fill(
  id: string,
  layer: string,
  color: string,
  filter?: FilterSpecification,
  minzoom = 0,
): LayerSpecification {
  return {
    id,
    type: "fill",
    ...from(layer),
    minzoom,
    ...(filter && { filter }),
    paint: { "fill-color": color },
  };
}

/** The roads, the widest last, so that they lie on top. */
const ROADS: {
  id: string;
  classes: string[];
  since: number;
  width: ExpressionSpecification;
}[] = [
  {
    id: "lane",
    classes: ["service", "track"],
    since: 14.5,
    width: growing([14.5, 0.8], [18, 7]),
  },
  {
    id: "street",
    classes: ["minor"],
    since: 12.5,
    width: growing([12.5, 0.6], [15, 3.5], [18, 15]),
  },
  {
    id: "road",
    classes: ["tertiary", "secondary"],
    since: 9.5,
    width: growing([9.5, 0.6], [13, 2.4], [15, 6], [18, 22]),
  },
  {
    id: "main",
    classes: ["primary", "trunk"],
    since: 6.5,
    width: growing([6.5, 0.5], [10, 1.6], [13, 3.6], [15, 8], [18, 26]),
  },
  {
    id: "highway",
    classes: ["motorway"],
    since: 5,
    width: growing([5, 0.6], [9, 1.8], [13, 4.6], [15, 9], [18, 28]),
  },
];

const roadLayers = (): LayerSpecification[] => {
  const line = (
    { id, classes, since }: (typeof ROADS)[number],
    paint: { "line-color": string; "line-width": ExpressionSpecification },
    kind: string,
  ): LayerSpecification => ({
    id: `${id}-${kind}`,
    type: "line",
    ...from("transportation"),
    minzoom: since,
    filter: oneOf("class", ...classes),
    layout: { "line-cap": "round", "line-join": "round" },
    paint,
  });
  return [
    // The edges of all of them first, so that crossings stay open.
    ...ROADS.map((road) =>
      line(
        road,
        {
          "line-color": "#e4dccd",
          "line-width": wider(road.width, 1.6),
        },
        "edge",
      ),
    ),
    ...ROADS.map((road) =>
      line(road, { "line-color": "#ffffff", "line-width": road.width }, "top"),
    ),
  ];
};

/** The same sizes with an edge around them, on both sides together. */
function wider(
  width: ExpressionSpecification,
  by: number,
): ExpressionSpecification {
  return width.map((part, index) =>
    index > 3 && index % 2 === 0 ? (part as number) + by : part,
  ) as unknown as ExpressionSpecification;
}

/** The names of towns, the largest ones from the furthest away. */
const PLACES: {
  id: string;
  classes: string[];
  zooms: [number, number];
  size: ExpressionSpecification;
  isBold?: boolean;
}[] = [
  {
    id: "part",
    classes: ["suburb", "neighbourhood", "quarter"],
    zooms: [12.5, 17],
    size: growing([12.5, 10.5], [16, 13]),
  },
  {
    id: "village",
    classes: ["village", "hamlet"],
    zooms: [10.5, 17],
    size: growing([10.5, 10.5], [15, 14]),
  },
  {
    id: "town",
    classes: ["town"],
    zooms: [8, 16],
    size: growing([8, 11], [14, 16]),
  },
  {
    id: "state",
    classes: ["state", "province"],
    zooms: [4, 8],
    size: growing([4, 10], [8, 14]),
  },
  {
    id: "city",
    classes: ["city"],
    zooms: [4.5, 14],
    size: growing([4.5, 11], [12, 20]),
    isBold: true,
  },
  {
    id: "country",
    classes: ["country"],
    zooms: [1, 6],
    size: growing([1, 10], [6, 16]),
    isBold: true,
  },
];

const halo = (color = LABEL) => ({
  "text-color": color,
  "text-halo-color": HALO,
  "text-halo-width": 1.4,
});

const labels = (): LayerSpecification[] => [
  {
    id: "water-name",
    type: "symbol",
    ...from("water_name"),
    minzoom: 3,
    filter: ["==", ["geometry-type"], "Point"],
    layout: {
      "text-field": NAME,
      "text-font": ["Noto Sans Italic"],
      "text-size": growing([3, 10], [14, 14]),
      "text-max-width": 7,
    },
    paint: {
      "text-color": "#6f93a8",
      "text-halo-color": "#e3eef4",
      "text-halo-width": 1,
    },
  },
  {
    id: "road-name",
    type: "symbol",
    ...from("transportation_name"),
    minzoom: 14,
    filter: oneOf("class", ...ROADS.flatMap(({ classes }) => classes).slice(2)),
    layout: {
      "text-field": NAME,
      "text-font": ["Noto Sans Regular"],
      "text-size": growing([14, 9.5], [18, 13]),
      "symbol-placement": "line",
      "symbol-spacing": 320,
    },
    paint: halo("#857e6e"),
  },
  {
    id: "airport-name",
    type: "symbol",
    ...from("aerodrome_label"),
    minzoom: 9.5,
    filter: ["has", "iata"],
    layout: {
      "text-field": NAME,
      "text-font": ["Noto Sans Regular"],
      "text-size": 11,
      "text-max-width": 9,
    },
    paint: halo(),
  },
  ...PLACES.map(
    ({ id, classes, zooms, size, isBold }): LayerSpecification => ({
      id: `${id}-name`,
      type: "symbol",
      ...from("place"),
      minzoom: zooms[0],
      maxzoom: zooms[1],
      filter: oneOf("class", ...classes),
      layout: {
        "text-field": NAME,
        "text-font": [isBold ? "Noto Sans Bold" : "Noto Sans Regular"],
        "text-size": size,
        "text-max-width": 8,
        "symbol-sort-key": ["coalesce", ["get", "rank"], 99],
        ...(id === "state" && {
          "text-transform": "uppercase" as const,
          "text-letter-spacing": 0.12,
        }),
      },
      paint: halo(id === "state" ? "#a39b89" : LABEL),
    }),
  ),
];

export const MAP_STYLE: StyleSpecification = {
  version: 8,
  sources: { world: { type: "vector", url: `${HOST}/planet` } },
  glyphs: `${HOST}/fonts/{fontstack}/{range}.pbf`,
  layers: [
    {
      id: "paper",
      type: "background",
      paint: { "background-color": PAPER },
    },
    fill("homes", "landuse", "#eee8dc", oneOf("class", "residential"), 9),
    fill("wood", "landcover", "#dbe4cd", oneOf("class", "wood")),
    fill("grass", "landcover", "#e6ebd8", oneOf("class", "grass"), 10),
    fill("sand", "landcover", "#f1e6cb", oneOf("class", "sand"), 9),
    fill("ice", "landcover", "#fbfcfd", oneOf("class", "ice")),
    fill("park", "park", "#dbe4cd", undefined, 7),
    fill("water", "water", WATER),
    {
      id: "river",
      type: "line",
      ...from("waterway"),
      minzoom: 8,
      paint: {
        "line-color": WATER,
        "line-width": growing([8, 0.5], [14, 2], [18, 7]),
      },
    },
    {
      id: "runway",
      type: "line",
      ...from("aeroway"),
      minzoom: 10,
      filter: oneOf("class", "runway", "taxiway"),
      paint: {
        "line-color": "#e2dacb",
        "line-width": growing([10, 0.8], [15, 14]),
      },
    },
    {
      id: "building",
      type: "fill",
      ...from("building"),
      minzoom: 14.5,
      paint: {
        "fill-color": "#e9e2d4",
        "fill-outline-color": "#ddd4c2",
      },
    },
    {
      id: "footpath",
      type: "line",
      ...from("transportation"),
      minzoom: 14.5,
      filter: oneOf("class", "path"),
      paint: {
        "line-color": "#cbbfa8",
        "line-width": growing([14.5, 0.8], [18, 2.5]),
        "line-dasharray": [2, 1.6],
      },
    },
    ...roadLayers(),
    {
      id: "rail",
      type: "line",
      ...from("transportation"),
      minzoom: 9,
      filter: oneOf("class", "rail", "transit"),
      paint: {
        "line-color": "#c9c0b1",
        "line-width": growing([9, 0.5], [15, 1.6]),
        "line-dasharray": [4, 2],
      },
    },
    {
      id: "ferry",
      type: "line",
      ...from("transportation"),
      minzoom: 8,
      filter: oneOf("class", "ferry"),
      paint: {
        "line-color": "#9fbccd",
        "line-width": 1.2,
        "line-dasharray": [3, 3],
      },
    },
    {
      id: "border",
      type: "line",
      ...from("boundary"),
      filter: [
        "all",
        ["<=", ["get", "admin_level"], 4],
        ["!=", ["get", "maritime"], 1],
      ],
      paint: {
        "line-color": "#bdb29c",
        "line-width": ["match", ["get", "admin_level"], 2, 1.3, 0.8],
        "line-dasharray": [3, 2],
      },
    },
    ...labels(),
  ],
};
