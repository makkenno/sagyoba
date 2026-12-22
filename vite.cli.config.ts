import { defineConfig } from "vite-plus";
import { licenseFileName } from "./scripts/append-licenses.ts";

/**
 * 配布するコマンド（server/src/main.ts）を、dist-cli/cli.js の1ファイルにする。
 * 使うライブラリ（ws）も中に入れ、npx で入れるものをこのパッケージだけにする。
 */
export default defineConfig({
  build: {
    emptyOutDir: true,
    // 中に入れたライブラリのライセンスの本文。
    license: { fileName: licenseFileName },
    outDir: "dist-cli",
    rolldownOptions: {
      // ws が、あれば使う追加のライブラリ。なくても動く。
      external: ["bufferutil", "utf-8-validate"],
      output: { entryFileNames: "cli.js" },
    },
    ssr: "server/src/main.ts",
    target: "node22",
  },
  publicDir: false,
  ssr: { noExternal: true },
});
