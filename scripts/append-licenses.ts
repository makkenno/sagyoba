import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import type { Plugin } from "vite-plus";

export const licenseFileName = "THIRD_PARTY_LICENSES.md";

/**
 * ビルドの license の一覧に出ないライセンスの本文を、後ろに足す。
 * - mermaid-prebundled.md: Mermaid のパーサー（@mermaid-js/parser）が、自分の JS の中に取り込んで配っている langium や chevrotain など。
 * - missing-from-packages.md: npm のパッケージに、ライセンスの本文が入っていないもの。
 */
export const appendLicenses = (...names: readonly string[]): Plugin => ({
  apply: "build",
  name: "append-licenses",
  // license の一覧は、ほかのプラグインの generateBundle より後に出るので、書き出した後のファイルに足す。
  writeBundle({ dir }) {
    if (dir === undefined) throw new Error("ビルドの出力先がありません。");
    const licensePath = path.join(dir, licenseFileName);
    const texts = [
      licensePath,
      ...names.map((name) => path.join(import.meta.dirname, "../licenses", name)),
    ].map((file) => readFileSync(file, "utf-8").trimEnd());
    writeFileSync(licensePath, `${texts.join("\n\n")}\n`);
  },
});
