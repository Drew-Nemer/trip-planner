import type { ViewChoice } from "@/features/schedule/view-button";
import {
  CarouselPicture,
  EveryDayPicture,
  OneDayPicture,
  OneLookPicture,
} from "./wardrobe-pictures";

/** The ways to look at what she wears. One without an address is left out. */
export function viewChoices(hrefs: {
  look: string | null;
  carousel: string | null;
  all: string;
  day: string;
}): ViewChoice[] {
  const choices = [
    {
      value: "look",
      label: "One look",
      picture: <OneLookPicture />,
      href: hrefs.look,
      push: true,
    },
    {
      value: "carousel",
      label: "Carousel",
      picture: <CarouselPicture />,
      href: hrefs.carousel,
      push: true,
    },
    {
      value: "all",
      label: "Every day",
      picture: <EveryDayPicture />,
      href: hrefs.all,
      push: false,
    },
    {
      value: "day",
      label: "One day",
      picture: <OneDayPicture />,
      href: hrefs.day,
      push: true,
    },
  ];
  return choices.flatMap(({ href, ...choice }) =>
    href ? [{ ...choice, href }] : [],
  );
}
