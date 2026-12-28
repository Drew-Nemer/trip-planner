import breakfast from "./pictures/breakfast.jpg";
import dinner from "./pictures/dinner.jpg";
import drive from "./pictures/drive.jpg";
import inn from "./pictures/inn.jpg";
import lunch from "./pictures/lunch.jpg";
import ski from "./pictures/ski.jpg";
import suitcase from "./pictures/suitcase.png";

// Our own drawings. They are imported rather than put in `public/`, because
// the app keeps a copy of imported files for when there is no signal.

/** The small scenes for a stop's card. */
export const SCENES = {
  breakfast: breakfast.src,
  dinner: dinner.src,
  drive: drive.src,
  inn: inn.src,
  lunch: lunch.src,
  ski: ski.src,
} as const;

export const SUITCASE = suitcase.src;
