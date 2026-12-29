# Third-party notices

Tripkit includes code adapted from the projects below. Each is released under the MIT License, whose text is at the end of this file. A file that carries adapted code says so in a comment at its top.

| Project | Copyright | What Tripkit adapted | Where it lives here |
| --- | --- | --- | --- |
| Duffel (github.com/tyler-class/Duffel) | Copyright (c) 2026 Tyler Class | The three kinds of amount rule and the way laundry shortens a trip (`src/shared/logic/quantity.ts`) | `src/features/packing/amounts.ts` |
| packing-list by Josh Approved (github.com/Josh-Approved/packing-list) | Copyright (c) 2026 Josh Williams | The amount calculation, the starter kits with their three levels, and the "one is enough for the group" flag (`src/data/trip.ts`) | `src/features/packing/amounts.ts`, `src/features/packing/kits.ts` |
| Pocket Wardrobe (github.com/abjelosevic88/pocket-homelab-wardrobe) | Copyright (c) 2026 Aleksandar Bjelosevic | 43 flat garment drawings (`web/src/components/Garment.tsx`) | `src/features/outfits/garment-picture/shapes.ts` |
| HumanForge Forge2D (github.com/abdulrehman043/humanforge) | Copyright (c) 2026 humanforge contributors | The outline and proportions of four hair and head-covering shapes (afro, half-up bun, space buns, hijab), re-fitted to Tripkit's figure (`src/forge2d/`) | `src/features/outfits/croquis/hair-extra.ts` |
| shadcn/ui (github.com/shadcn-ui/ui) | Copyright (c) 2023 shadcn | The ready-made accordion, alert dialog, avatar, context menu, dialog, dropdown menu, popover, progress, skeleton and tooltip (`apps/v4/registry/new-york-v4/ui/`), some trimmed | `src/components/ui/` |
| NomadNote (github.com/Ghostsheep1/NomadNote) | Copyright (c) 2026 Henrique Ribeiro | Four of the trip checks: a day with too much in it, the same plan twice, a plan with no place, and a plan that may need booking (`analyzeTrip` in `features/itinerary/algorithm.ts`, `estimateReservationRisk` in `components/TripStressRadar.tsx`) | `src/features/itinerary/trip-check.ts` |
| dayGLANCE (github.com/krelltunez/dayGLANCE) | Copyright (c) 2026 krelltunez | The builder that turns a day into plan, gap and overlap rows with its stepped gap heights (`src/components/MobileListView.jsx`), the lane packing for overlapping plans (`src/utils/intervalLanes.js`) and the merging of busy stretches (`packages/agenda-core/src/dayOccupancy.js`) | `src/features/itinerary/day-list.ts` |
| trip-planner-public (github.com/sherifrezkalla/trip-planner-public) | Copyright (c) 2026 Trip Planner contributors | How close the last free day to cancel is (`cancellationRisk` in `lib/reservations.ts`), the five parts of a day with a start for each (`lib/schema.ts`, `lib/opening-hours.ts`), and the six-hour look ahead for rain (`parseTodayWeather` in `lib/weather.ts`) | `src/features/itinerary/cancel-by.ts`, `src/features/itinerary/loose-time.ts`, `src/features/weather/soon.ts` |
| avatars-customizer (github.com/schoolhouse-world/avatars-customizer) | Copyright (c) 2019 Chris Gross | The shape of its editor: a preview, a tab per part, and drawn pieces and colours to pick from (`src/index.js`) | `src/features/outfits/croquis/piece-editor.tsx` |

When code from another project is brought in, add a row for it here in the same change, and put an "adapted from" comment at the top of the file that carries it. Ideas rebuilt in Tripkit's own code need no entry.

## MIT License

Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.
