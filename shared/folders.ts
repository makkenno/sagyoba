/** 図のフォルダの中のフォルダと、ファイルがどこにあるか。 */
import { z } from "zod";
import { SyncedFileNameSchema } from "./values.ts";

/** フォルダを入れ子にできる深さ。 */
export const maxFolderDepth = 6;

/** ソースコードの部品を入れる所なので、中を読まない。 */
const skippedName = "node_modules";

const FolderNameSchema = z
  .string()
  .max(120)
  .regex(/^[^./\\\0\s][^/\\\0]*$/u)
  .refine((name) => name === name.trim() && name !== skippedName);

/** 図のフォルダから見た、中のフォルダの場所（`仕事/2026`）。外を指す場所や、隠しフォルダは受け付けない。 */
export const SubfolderSchema = z
  .string()
  .refine((path) => {
    const names = path.split("/");
    return (
      names.length <= maxFolderDepth &&
      names.every((name) => FolderNameSchema.safeParse(name).success)
    );
  })
  .brand<"Subfolder">();
export type Subfolder = z.infer<typeof SubfolderSchema>;

/** ファイルの置き場所。folder がなければ、図のフォルダの直下。 */
const FilePlaceSchema = z
  .object({ folder: SubfolderSchema.optional(), name: SyncedFileNameSchema })
  .readonly();
export type FilePlace = z.infer<typeof FilePlaceSchema>;

/**
 * フォルダと、ファイルの置き場所。
 * リンクもコメントもファイルの名前だけで指すので、どのフォルダに動かしても切れない。その代わり、名前は全体で1つだけにする。
 */
export const FileLayoutSchema = z
  .object({
    folders: z
      .array(
        z
          .object({
            /** 中に何もないか。何もないフォルダだけを消せる。 */
            isEmpty: z.boolean(),
            path: SubfolderSchema,
          })
          .readonly(),
      )
      .readonly(),
    places: z.array(FilePlaceSchema).readonly(),
    /** 同じ名前のファイルがほかのフォルダにあるので、読まなかったもの。 */
    repeated: z.array(FilePlaceSchema).readonly(),
  })
  .readonly();
export type FileLayout = z.infer<typeof FileLayoutSchema>;

/** ファイルかフォルダを動かす、フォルダを作る、消す。to か folder がなければ、図のフォルダの直下。 */
export const FolderChangeSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create"), folder: SubfolderSchema }).readonly(),
  z
    .object({
      action: z.literal("move-file"),
      folder: SubfolderSchema.optional(),
      name: SyncedFileNameSchema,
    })
    .readonly(),
  /** 名前を変えるときも、これを使う。 */
  z
    .object({ action: z.literal("move-folder"), from: SubfolderSchema, to: SubfolderSchema })
    .readonly(),
  z.object({ action: z.literal("remove"), folder: SubfolderSchema }).readonly(),
]);
export type FolderChange = z.infer<typeof FolderChangeSchema>;

/** 1つ上のフォルダ。図のフォルダの直下なら undefined。 */
export const toParentFolder = (folder: Subfolder): Subfolder | undefined => {
  const end = folder.lastIndexOf("/");
  return end === -1 ? undefined : SubfolderSchema.parse(folder.slice(0, end));
};

/** フォルダの中のフォルダの場所。使えない名前か、深すぎれば undefined。 */
export const toChildFolder = (
  parent: Subfolder | undefined,
  name: unknown,
): Subfolder | undefined => {
  const { data } = FolderNameSchema.safeParse(name);
  return SubfolderSchema.safeParse(parent === undefined ? data : `${parent}/${data ?? ""}`).data;
};

/** folder が、parent か、その中にあるか。 */
export const isInFolder = (folder: Subfolder | undefined, parent: Subfolder): boolean =>
  folder === parent || folder?.startsWith(`${parent}/`) === true;

/** 大文字と小文字や、濁点の持ち方だけが違う名前は、同じ名前とみなす。同じファイルになる PC がある。 */
const ComparableNameSchema = z
  .string()
  .transform((name) => name.normalize("NFC").toLowerCase())
  .brand<"ComparableName">();
export type ComparableName = z.infer<typeof ComparableNameSchema>;

export const toComparableName = (name: unknown): ComparableName => ComparableNameSchema.parse(name);
