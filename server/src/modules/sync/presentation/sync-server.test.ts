import { createServer } from "node:http";
import { PassThrough } from "node:stream";
import { describe, expect, it } from "vite-plus/test";
import { fileSyncPath } from "#shared/sync-protocol.ts";
import { createSyncServer } from "./sync-server.ts";

describe("sync server", () => {
  it("survives a refused connection that breaks before the answer is written", () => {
    const httpServer = createServer();
    const { stop } = createSyncServer({
      hasKey: () => false,
      httpServer,
      onError: () => {},
      run: async () => await Promise.reject(new Error("届かないはず")),
    });
    const socket = new PassThrough();
    httpServer.emit("upgrade", { headers: {}, url: fileSyncPath }, socket, Buffer.alloc(0));
    // 受け取り手がなければ、ここで例外になる。
    expect(() => socket.emit("error", new Error("ECONNRESET"))).not.toThrow();
    expect(socket.destroyed).toBeTruthy();
    stop();
  });
});
