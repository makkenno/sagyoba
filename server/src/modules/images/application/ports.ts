import type { CommentImage } from "#shared/comment-images.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";

/** コメントに添えた画像の置き場所。 */
export interface ImageRepository {
  /** 前からある画像は書き換えない。 */
  readonly add: (image: CommentImage) => Promise<void>;
  /** なければ undefined。 */
  readonly read: (name: ImageName) => Promise<ImageContent | undefined>;
}
