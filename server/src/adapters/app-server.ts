import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import type { IncomingMessage, OutgoingHttpHeaders, Server, ServerResponse } from "node:http";
import path from "node:path";
import { fileSyncMetaTag, fileSyncPath } from "#shared/sync-protocol.ts";
import { isLocalHost } from "../shared/local-host.ts";
import { runInBackground } from "../shared/run-in-background.ts";

const contentTypes: Readonly<Record<string, string>> = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".ttf": "font/ttf",
  ".woff": "font/woff",
  ".woff2": "font/woff2",
};

/** ページから通信できる相手を、このサーバーだけにする。図の中身が外へ出ないことを、ブラウザにも守らせる。 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "connect-src 'self' blob: data:",
  "font-src 'self' data:",
  // 添えた PDF を、ブラウザの PDF の画面で見せるため。
  "frame-src 'self' blob:",
  "img-src 'self' blob: data:",
  "style-src 'self' 'unsafe-inline'",
  "base-uri 'none'",
  "form-action 'none'",
  "frame-ancestors 'none'",
  "object-src 'none'",
].join("; ");

interface AppFile {
  readonly body: Buffer;
  readonly filePath: string;
}

/** URL を、アプリのフォルダの中のファイルにする。外を指すものは undefined。 */
const toAppFilePath = (appDirectory: string, url: string): string | undefined => {
  try {
    const [encoded = "/"] = url.split("?", 1);
    const pathname = decodeURIComponent(encoded);
    const filePath = path.join(appDirectory, pathname === "/" ? "index.html" : pathname);
    return filePath.startsWith(appDirectory + path.sep) && !pathname.includes("\0")
      ? filePath
      : undefined;
  } catch {
    return undefined;
  }
};

const readAppFile = async (filePath: string): Promise<Buffer | undefined> => {
  try {
    const body = await readFile(filePath);
    return path.basename(filePath) === "index.html"
      ? Buffer.from(body.toString("utf-8").replace("</head>", `${fileSyncMetaTag}</head>`))
      : body;
  } catch (error) {
    const code = error instanceof Error && "code" in error ? error.code : undefined;
    if (code === "ENOENT" || code === "EISDIR" || code === "ENOTDIR") {
      return undefined;
    }
    throw error;
  }
};

const findAppFile = async (appDirectory: string, url: string): Promise<AppFile | undefined> => {
  const filePath = toAppFilePath(appDirectory, url);
  const body = filePath === undefined ? undefined : await readAppFile(filePath);
  return filePath === undefined || body === undefined ? undefined : { body, filePath };
};

const toHeaders = ({ body, filePath }: AppFile): OutgoingHttpHeaders => ({
  "Cache-Control": filePath.includes(`${path.sep}assets${path.sep}`)
    ? "public, max-age=31536000, immutable"
    : "no-store",
  "Content-Length": body.byteLength,
  "Content-Security-Policy": contentSecurityPolicy,
  "Content-Type": contentTypes[path.extname(filePath)] ?? "application/octet-stream",
  "Referrer-Policy": "no-referrer",
  "X-Content-Type-Options": "nosniff",
});

const respond = async (
  appDirectory: string,
  { headers, method, url }: IncomingMessage,
  response: ServerResponse,
): Promise<void> => {
  if (!isLocalHost(headers.host)) {
    response.writeHead(403).end();
    return;
  }
  if (method !== "GET" && method !== "HEAD") {
    response.writeHead(405, { Allow: "GET, HEAD" }).end();
    return;
  }
  const file = await findAppFile(appDirectory, url ?? "/");
  if (file === undefined) {
    response.writeHead(404).end();
    return;
  }
  // HEAD のときの本文は、Node.js が送らない。
  response.writeHead(200, toHeaders(file)).end(file.body);
};

/** ビルドしたアプリ（appDirectory）を、この PC の中にだけ配るサーバー。 */
export const createAppServer = (appDirectory: string): Server => {
  const server = createServer((request, response) => {
    runInBackground(
      async () => {
        await respond(appDirectory, request, response);
      },
      (reason) => {
        console.error(reason);
        response.destroy();
      },
    );
  });
  server.on("upgrade", (request, socket) => {
    if (request.url !== fileSyncPath) {
      socket.destroy();
    }
  });
  return server;
};
