import { lstat, rename } from "node:fs/promises";
import { hasErrorCode } from "./folder-config.ts";

/** ファイルを移す。なければ何もしない。大きすぎて読めないものも移せるよう、中身は読まない。 */
export const moveFile = async (from: string, to: string): Promise<void> => {
  try {
    const status = await lstat(from);
    if (status.isFile()) {
      await rename(from, to);
    }
  } catch (error) {
    if (!hasErrorCode(error, "ENOENT")) {
      throw error;
    }
  }
};
