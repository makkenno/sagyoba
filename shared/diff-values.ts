/** 差分から読む値の型。 */
import { z } from "zod";

/** 差分のファイルの1行。まだ何の行か分からない。 */
export const RawLineSchema = z.string().brand<"DiffRawLine">();
export type RawLine = z.infer<typeof RawLineSchema>;

/** 差分に書いてある、ファイルの場所。 */
export const DiffPathSchema = z.string().brand<"DiffPath">();
export type DiffPath = z.infer<typeof DiffPathSchema>;

/** 変更前か変更後のファイルの行番号。 */
export const DiffLineNumberSchema = z.int().min(0).brand<"DiffLineNumber">();
export type DiffLineNumber = z.infer<typeof DiffLineNumberSchema>;

/** 印（+ や -）を除いた、行の中身。 */
export const DiffLineTextSchema = z.string().brand<"DiffLineText">();
export type DiffLineText = z.infer<typeof DiffLineTextSchema>;

/** 行の数。 */
export const DiffLineCountSchema = z.int().min(0).brand<"DiffLineCount">();
export type DiffLineCount = z.infer<typeof DiffLineCountSchema>;

/** ファイルの差分を上から並べたときの、何番目の行か。0から数える。 */
export const DiffRowIndexSchema = z.int().min(0).brand<"DiffRowIndex">();
export type DiffRowIndex = z.infer<typeof DiffRowIndexSchema>;

/** 差分の先頭に書いた、PR の情報の1つ。 */
export const DiffSourceValueSchema = z.string().trim().brand<"DiffSourceValue">();
export type DiffSourceValue = z.infer<typeof DiffSourceValueSchema>;
