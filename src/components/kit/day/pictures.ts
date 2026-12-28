import breakfast from "./pictures/breakfast.jpg";
import bus from "./pictures/bus.jpg";
import coffee from "./pictures/coffee.jpg";
import dinner from "./pictures/dinner.jpg";
import drive from "./pictures/drive.jpg";
import inn from "./pictures/inn.jpg";
import lunch from "./pictures/lunch.jpg";
import packing from "./pictures/packing.jpg";
import photo from "./pictures/photo.jpg";
import plane from "./pictures/plane.jpg";
import purse from "./pictures/purse.png";
import ready from "./pictures/ready.jpg";
import ski from "./pictures/ski.jpg";
import stay from "./pictures/stay.jpg";
import suitcase from "./pictures/suitcase.png";
import tote from "./pictures/tote.png";
import train from "./pictures/train.jpg";

// Our own drawings. They are imported rather than put in `public/`, because
// the app keeps a copy of imported files for when there is no signal.

/** The small scenes for a stop's card. A plan with none shows its icon. */
export const SCENES = {
  breakfast: breakfast.src,
  bus: bus.src,
  coffee: coffee.src,
  dinner: dinner.src,
  drive: drive.src,
  inn: inn.src,
  lunch: lunch.src,
  packing: packing.src,
  photo: photo.src,
  plane: plane.src,
  ready: ready.src,
  ski: ski.src,
  stay: stay.src,
  train: train.src,
} as const;

/** The bags that can stand in a scene. */
export const BAGS = {
  suitcase,
  tote,
  purse,
} as const;
