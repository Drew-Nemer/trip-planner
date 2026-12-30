import { basename } from "node:path";
import image from "next/dist/compiled/image-size/index.js";

/**
 * What a drawn picture is in the code: its address and its size. Next.js adds
 * a blurred preview to every imported picture. With hundreds of small ones
 * that was a fifth of the code each page loads, and only the photos of the
 * scenes, which are JPEGs, are ever shown blurred first.
 */
export default function plainPicture(picture) {
  const { width, height } = image.imageSize(picture);
  const file = JSON.stringify(`./${basename(this.resourcePath)}?file`);
  return `import src from ${file};\nexport default { src, width: ${width}, height: ${height} };\n`;
}
export const raw = true;
