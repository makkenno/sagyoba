import os from "node:os";
import path from "node:path";

/**
 * 使う人の設定や記録を置くファイルの場所。
 * 図のフォルダに置くと、ほかの人が作ったフォルダを開いただけで効いてしまうので、使う人の設定のフォルダに置く。
 */
export const toConfigPath = (name: string): string =>
  path.join(process.env.SAGYOBA_CONFIG_DIR ?? path.join(os.homedir(), ".config", "sagyoba"), name);
