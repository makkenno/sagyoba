import { z } from "zod";
import { ReviewDraftSchema } from "#shared/review-drafts.ts";
import { orMissing, parseJson } from "#shared/values.ts";
import { toFolderConfigPath, writePrivateJson } from "../../../adapters/folder-config.ts";
import { readText } from "../../../adapters/read-text.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";
import type { ReviewDraftRepository } from "../application/ports.ts";

/** 読めない下書きだけを捨て、ほかは残す。 */
const DraftsFileSchema = z.array(orMissing(ReviewDraftSchema));

/**
 * 図のフォルダ（directory）の差分に書いた、レビューの下書き。
 * 頼むと人が書いたコメントとして AI に渡るので、もらったフォルダに仕込まれたものが混ざらないよう、図のフォルダには置かない。
 */
export const createReviewDraftRepository = (directory: string): ReviewDraftRepository => {
  const runInOrder = createRunInOrder();
  const toFile = async () => await toFolderConfigPath(directory, "review-drafts", ".json");
  const list = async () => {
    const data: unknown = parseJson(await readText(await toFile()));
    return (DraftsFileSchema.safeParse(data).data ?? []).filter((draft) => draft !== undefined);
  };
  return {
    list,
    update: async (change) => {
      await runInOrder(async () => {
        await writePrivateJson(await toFile(), change(await list()));
      });
    },
  };
};
