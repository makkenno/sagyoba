import type { CommentImage, ImageSaveResult, LoadedImage } from "#shared/comment-images.ts";
import type { ImageContent, ImageName } from "#shared/values.ts";

type ImageRequests = {
  /** 送れたかどうかを返す。 */
  readonly sendRead: (name: ImageName) => boolean;
  readonly sendSave: (image: CommentImage) => boolean;
};

/** コメントに添えた画像を、サーバーに保存し、サーバーから読む。同じ名前の画像は変わらないので、1回だけ読む。 */
export function createImageExchange({ sendRead, sendSave }: ImageRequests) {
  const images = new Map<ImageName, Promise<ImageContent | undefined>>();
  /** 頼んだが、まだ届いていないもの。 */
  const loadings = new Map<ImageName, (content: ImageContent | undefined) => void>();
  const savings = new Map<ImageName, (isSaved: boolean) => void>();
  const finishSaving = ({ isSaved, name }: ImageSaveResult) => {
    savings.get(name)?.(isSaved);
    savings.delete(name);
  };

  return {
    /** 切れた。保存できたか分からないので、できなかったことにする。読むものは、つながったら頼み直す。 */
    disconnect: () => {
      for (const name of savings.keys()) finishSaving({ isSaved: false, name });
    },
    finishSaving,
    /** 画像がなければ undefined。つながっていなければ、つながるまで待つ。 */
    load: (name: ImageName): Promise<ImageContent | undefined> => {
      const known = images.get(name);
      if (known !== undefined) return known;
      const image = new Promise<ImageContent | undefined>((resolve) => {
        loadings.set(name, resolve);
      });
      images.set(name, image);
      sendRead(name);
      return image;
    },
    receive: ({ content, name }: LoadedImage) => {
      loadings.get(name)?.(content);
      loadings.delete(name);
    },
    reconnect: () => {
      for (const name of loadings.keys()) sendRead(name);
    },
    /** 保存できたかどうかを返す。 */
    save: (image: CommentImage): Promise<boolean> =>
      new Promise((resolve) => {
        savings.set(image.name, resolve);
        if (!sendSave(image)) finishSaving({ isSaved: false, name: image.name });
      }),
  };
}
