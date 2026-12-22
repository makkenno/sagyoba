import { fileURLToPath } from "node:url";
import type { Plugin } from "vite-plus";
import { fileSyncMetaName } from "#shared/sync-protocol.ts";
import { toSyncKeyHash } from "#shared/values.ts";
import { createSyncKey } from "../adapters/sync-key.ts";
import { startFileSync } from "./start-file-sync.ts";

/** 開発サーバーで、フォルダの .mmd ファイルとブラウザの図を同期する。 */
export const fileSyncPlugin = (directory: string): Plugin => ({
  apply: (_config, { command, isPreview }) => command === "serve" && isPreview !== true,
  async configureServer(server) {
    const { config, httpServer } = server;
    if (httpServer === null) {
      return;
    }
    const key = createSyncKey();
    const stop = await startFileSync({
      cliPath: fileURLToPath(new URL("../main.ts", import.meta.url)),
      directory,
      httpServer,
      key,
      onError: (message) => {
        config.logger.error(message);
      },
    });
    httpServer.once("close", stop);
    // 端末に出す URL に、合言葉を付ける。
    server.printUrls = () => {
      for (const url of server.resolvedUrls?.local ?? []) {
        config.logger.info(`Sagyoba: ${url}${toSyncKeyHash(key)}`);
      }
    };
  },
  name: "sagyoba:file-sync",
  // ページに、同期するサーバーが配ったことの印を付ける。
  transformIndexHtml: () => [
    { attrs: { content: "on", name: fileSyncMetaName }, injectTo: "head", tag: "meta" },
  ],
});
