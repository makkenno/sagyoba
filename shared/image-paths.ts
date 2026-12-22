import { internalFolder } from "./sync-protocol.ts";
import { ImageNameSchema, ImagePathSchema, type ImageName, type ImagePath } from "./values.ts";

/** 図のフォルダから見た、コメントに添えた画像を置くフォルダ。 */
export const imageFolder = `${internalFolder}/images`;

export function toImagePath(name: ImageName): ImagePath {
  return ImagePathSchema.parse(`${imageFolder}/${name}`);
}

/** コメントに書かれた画像の場所から、添えた画像の名前にする。ほかの場所の画像なら undefined。 */
export function toImageName(imagePath: unknown): ImageName | undefined {
  const start = `${imageFolder}/`;
  if (typeof imagePath !== "string" || !imagePath.startsWith(start)) return undefined;
  return ImageNameSchema.safeParse(imagePath.slice(start.length)).data;
}
