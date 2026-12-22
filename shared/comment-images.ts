/** コメントに添えた画像を、画面とサーバーのあいだで渡す形。 */
import { z } from "zod";
import { ImageContentSchema, ImageNameSchema } from "./values.ts";

export const NamedImageSchema = z.object({ name: ImageNameSchema }).readonly();

/** コメントに添えた画像。 */
export const CommentImageSchema = z
  .object({ content: ImageContentSchema, name: ImageNameSchema })
  .readonly();
export type CommentImage = z.infer<typeof CommentImageSchema>;

/** 読んだ画像。ないか読めなければ、content は undefined。 */
export const LoadedImageSchema = z
  .object({ content: ImageContentSchema.optional(), name: ImageNameSchema })
  .readonly();
export type LoadedImage = z.infer<typeof LoadedImageSchema>;

export const ImageSaveResultSchema = z
  .object({ isSaved: z.boolean(), name: ImageNameSchema })
  .readonly();
export type ImageSaveResult = z.infer<typeof ImageSaveResultSchema>;
