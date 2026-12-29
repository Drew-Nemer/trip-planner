/**
 * The object each supporting page shows. Named one by one and not taken from
 * the pictures of plans: those change with the plan they stand for, and a
 * dead link once came with a hotel bed.
 */
export { default as ticket } from "@/features/pictures/objects/ticket.webp";
export { default as key } from "./pictures/key.webp";
export { default as signpost } from "./pictures/signpost-lost.webp";
export { default as suitcase } from "./pictures/suitcase.webp";

/**
 * A lodge with its lights on. The offline script shows the same picture when
 * nothing else can be fetched, so it has an address that never changes.
 */
export const lodge = { src: "/offline/lodge.webp", width: 510, height: 534 };
