import { z } from "zod";
import type { ByteCount, TrashKeep } from "#shared/trash.ts";
import type { ImageName } from "#shared/values.ts";
import type { Instant } from "../../../shared/values.ts";

/** ごみ箱のフォルダにあるファイルの名前。はじめに、移した時刻が付いている。 */
export const TrashNameSchema = z.string().min(1).brand<"TrashName">();
export type TrashName = z.infer<typeof TrashNameSchema>;

export interface TrashItem {
  readonly bytes: ByteCount;
  readonly name: TrashName;
  readonly trashedAt: Instant;
}

/** コメントに添えた画像。usedBy は、使っているもの。ごみ箱の中だけで使っていれば trash。 */
export interface StoredImage {
  readonly bytes: ByteCount;
  readonly name: ImageName;
  readonly usedBy: "file" | "nothing" | "trash";
}

/** 画像が使われていないと、はじめに分かった時刻。 */
export type UnusedSince = ReadonlyMap<ImageName, Instant>;

const day = 24 * 60 * 60_000;

/** 残しておく日数が過ぎたか。 */
export const isExpired = (since: Instant, now: Instant, keep: TrashKeep): boolean =>
  keep !== "never" && now - since >= Number(keep) * day;

/** 使われていない画像の記録を、今の様子に合わせる。また使われたものは忘れて、次は数え直す。 */
export const toUnusedSince = (
  images: readonly StoredImage[],
  known: UnusedSince,
  now: Instant,
): UnusedSince =>
  new Map(
    images
      .filter(({ usedBy }) => usedBy === "nothing")
      .map(({ name }) => [name, known.get(name) ?? now]),
  );
