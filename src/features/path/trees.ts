/** Flat paper shapes in the landscapes' own style, standing on their foot. */
const FIR = `<rect x="-2" y="-7" width="4" height="7" fill="#7a5442"/><path d="M0-60C-3-48-8-42-11-39Q-7-37-5-38C-8-30-13-26-16-23Q-10-21-7-22C-11-14-16-10-20-8Q-10-4 0-5Z" fill="#6b9488"/><path d="M0-60C3-48 8-42 11-39Q7-37 5-38C8-30 13-26 16-23Q10-21 7-22C11-14 16-10 20-8Q10-4 0-5Z" fill="#4b7468"/>`;
const LEAFY = `<rect x="-2" y="-18" width="4" height="18" fill="#8a6750"/><circle cx="0" cy="-33" r="17" fill="#7fa98b"/><path d="M0-50a17 17 0 0 1 0 34q9-17 0-34z" fill="#66937a"/>`;
const SHAPES = {
  fir: FIR,
  leafy: LEAFY,
  capped: `${LEAFY}<path d="M-16-39A17 17 0 0 1 16-39Q11-43 7-40Q2-45-4-40Q-10-44-16-39Z" fill="#fff"/>`,
  palm: `<path d="M-3 0Q-1-26 6-46L9-45Q3-24 3 0Z" fill="#a9825c"/><path d="M8-46Q-10-58-20-42Q-6-48 8-46Q-4-62 6-66Q14-58 8-46Q18-62 32-50Q18-52 8-46Q24-44 27-30Q18-40 8-46Q-4-42-9-28Q-8-42 8-46Z" fill="#5f9a86"/>`,
  cactus: `<path d="M0 0V-44M0-16H-13V-30M0-22H13V-37" fill="none" stroke="#6f9f86" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`,
  tuft: `<path d="M0 0Q-3-9-11-12M0 0Q-1-11-4-18M0 0Q1-11 5-18M0 0Q3-8 11-11" fill="none" stroke="#8fae7f" stroke-width="2" stroke-linecap="round"/>`,
  lamp: `<path d="M-3.500 0h7M0 0V-44" stroke="#48535f" stroke-width="2.600" stroke-linecap="round"/><path d="M-5-57h10l-2 13h-6z" fill="#ffe3a0"/><path d="M-7-57h14l-4-5h-6z" fill="#48535f"/>`,
};
export type TreeKind = keyof typeof SHAPES;

/** Every shape is drawn in a box this large, its foot in the middle below. */
export const TREE_BOX = 70;

const loaded = new Map<TreeKind, HTMLImageElement>();

export function treePicture(kind: TreeKind): HTMLImageElement {
  let image = loaded.get(kind);
  if (!image) {
    image = new Image(TREE_BOX * 6, TREE_BOX * 6);
    image.src = `data:image/svg+xml,${encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" width="${TREE_BOX * 6}" height="${TREE_BOX * 6}" viewBox="${-TREE_BOX / 2} ${-TREE_BOX} ${TREE_BOX} ${TREE_BOX}">${SHAPES[kind]}</svg>`,
    )}`;
    loaded.set(kind, image);
  }
  return image;
}

/** A steady random number for a place, so nothing jumps when it is redrawn. */
export function chance(seed: number): number {
  let t = Math.imul((seed ^ 0x9e3779b9) >>> 0, 0x85ebca6b);
  t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35);
  return ((t ^ (t >>> 16)) >>> 0) / 4294967296;
}
