/**
 * Movement and finger gestures for the whole app. Each piece is our own
 * code, written from how the effect should behave. Rules and where each one
 * belongs: design/ui-elements.md, "Movement".
 */
export { Dock, DockItem } from "./dock";
export {
  DragArea,
  DragPiece,
  DropSpot,
  DropTarget,
  useCarried,
  useDragPiece,
  useDropTarget,
} from "./drag";
export { ExpandGroup, ExpandRow } from "./expand-row";
export {
  flyHome,
  flyIntoBag,
  flyOn,
  flyOutOfBag,
  slideAcross,
  useFlying,
} from "./flights";
export {
  PressAndHold,
  type SwipeAction,
  SwipeRow,
  usePressAndHold,
} from "./gestures";
export { LeanCard, LeanLayer, RisingPin } from "./lean";
export { moveRow, type Place } from "./logic";
export { MoveBoard, type MoveDay, MoveList, MoveRow } from "./move";
export { useSwipeSections } from "./page-swipe";
export { RollingNumber } from "./rolling-number";
export { SendButton } from "./send-button";
export { SlideTile, type TileSlide } from "./slide-tile";
export { FadeSwap, type Segment, SlidingSegments } from "./sliding-segments";
export { Trail, TrailStop } from "./trail";
export { useReducedMotion } from "./use-reduced-motion";
