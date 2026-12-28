import {
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSnow,
  CloudSun,
  type LucideIcon,
  Sun,
} from "lucide-react";

type Condition = { label: string; icon: LucideIcon };

// WMO weather interpretation codes, as returned by Open-Meteo, grouped by
// the highest code in each band.
const BANDS: [number, Condition][] = [
  [0, { label: "Clear", icon: Sun }],
  [2, { label: "Partly cloudy", icon: CloudSun }],
  [3, { label: "Cloudy", icon: Cloud }],
  [48, { label: "Fog", icon: CloudFog }],
  [57, { label: "Drizzle", icon: CloudDrizzle }],
  [67, { label: "Rain", icon: CloudRain }],
  [77, { label: "Snow", icon: CloudSnow }],
  [82, { label: "Showers", icon: CloudRain }],
  [86, { label: "Snow showers", icon: CloudSnow }],
  [99, { label: "Thunderstorms", icon: CloudLightning }],
];

export function conditionFor(code: number): Condition {
  return (BANDS.find(([max]) => code <= max) ?? BANDS[2])[1];
}
