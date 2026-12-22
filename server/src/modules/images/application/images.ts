import type { CommentImage, ImageSaveResult, LoadedImage } from "#shared/comment-images.ts";
import type { ImageName } from "#shared/values.ts";
import type { ImageRepository } from "./ports.ts";

interface ImagesOptions {
  readonly onError: (error: unknown) => void;
  readonly repository: ImageRepository;
}

/** コメントに添えた画像を読み書きする。画面が返事を待ち続けないよう、失敗も返事にする。 */
export const createImages = ({ onError, repository }: ImagesOptions) => ({
  read: async (name: ImageName): Promise<LoadedImage> => {
    try {
      return { content: await repository.read(name), name };
    } catch (error) {
      onError(error);
      return { name };
    }
  },
  save: async (image: CommentImage): Promise<ImageSaveResult> => {
    const { name } = image;
    try {
      await repository.add(image);
      return { isSaved: true, name };
    } catch (error) {
      onError(error);
      return { isSaved: false, name };
    }
  },
});

export type SavedImages = ReturnType<typeof createImages>;
