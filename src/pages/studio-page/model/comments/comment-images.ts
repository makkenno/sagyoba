import type { CommentImage } from "#shared/comment-images.ts";
import { imageFolder, toImagePath } from "#shared/image-paths.ts";
import { ImageContentSchema, ImageNameSchema, maxImageMegabytes } from "#shared/values.ts";
import { t } from "../../../../shared/lib/i18n";

/** 添えられる画像の種類と、保存するときの拡張子。 */
const extensions: ReadonlyMap<string, string> = new Map([
  ["image/gif", "gif"],
  ["image/jpeg", "jpg"],
  ["image/png", "png"],
  ["image/webp", "webp"],
]);

export const acceptedImageTypes = [...extensions.keys()].join(",");

/** 送る前の、コメントに添える画像。 */
export type DraftImage = CommentImage & {
  /** 人が付けたファイルの名前。 */
  readonly label: string;
  readonly url: string;
};

const imagePattern = new RegExp(
  String.raw`!\[[^\]]*\]\(${imageFolder.replaceAll(".", String.raw`\.`)}/[\w.-]+\)`,
  "gu",
);

/** 添えられない種類か、大きすぎるか、読めなければ undefined。 */
export async function readDraftImage(file: File): Promise<DraftImage | undefined> {
  const extension = extensions.get(file.type);
  if (extension === undefined || file.size > maxImageMegabytes * 1024 * 1024) return undefined;
  const url = await readDataUrl(file);
  const { data: content } = ImageContentSchema.safeParse(url.slice(url.indexOf(",") + 1));
  if (content === undefined) return undefined;
  const name = ImageNameSchema.parse(`${crypto.randomUUID()}.${extension}`);
  return { content, label: file.name, name, url };
}

/** 読めなければ空。 */
function readDataUrl(file: File): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.addEventListener("load", () => {
      resolve(typeof reader.result === "string" ? reader.result : "");
    });
    reader.addEventListener("error", () => {
      resolve("");
    });
    reader.readAsDataURL(file);
  });
}

/** 文の後ろに、画像を Markdown で足す。AI は、書いてある場所のファイルを開いて見る。 */
export function toTextWithImages(
  text: string,
  images: readonly Pick<DraftImage, "label" | "name">[],
): string {
  const links = images.map(
    ({ label, name }) =>
      `![${label.replaceAll(/[[\]\\*`<\s]+/gu, " ").trim()}](${toImagePath(name)})`,
  );
  return [text, ...links].filter((part) => part !== "").join("\n\n");
}

/** 一覧などに短く出す文。画像の場所の代わりに、画像があることだけを出す。 */
export function toShortText(text = ""): string {
  return text.replaceAll(imagePattern, t("（画像）"));
}
