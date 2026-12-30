import { conditionFor } from "./conditions";
import type { DayWeather as Weather } from "./forecast";

/** A day's forecast in one line: icon, high and low. */
export function DayWeather({ weather }: { weather: Weather }) {
  const { label, icon: Icon } = conditionFor(weather.code);
  const wet =
    weather.wet !== null && weather.wet >= 40 ? `, ${weather.wet}% chance` : "";
  return (
    <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
      <Icon className="size-4 shrink-0" aria-hidden />
      <span>
        <span className="sr-only">
          {label}
          {wet}, high{" "}
        </span>
        <span className="font-medium text-ink">{weather.high}°</span>
        <span className="sr-only">, low</span> {weather.low}°
        <span aria-hidden>
          {" "}
          · {label}
          {wet}
        </span>
      </span>
    </span>
  );
}
