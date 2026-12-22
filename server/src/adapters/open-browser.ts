import { spawn } from "node:child_process";
import { rmSync } from "node:fs";
import { mkdtemp, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

interface Opener {
  readonly args: readonly string[];
  readonly command: string;
  /** コマンドの標準入力に渡す文。 */
  readonly input?: string;
}

/** 合言葉の入った URL に移るだけのページを、自分だけが読めるフォルダに作る。 */
const writeRedirectPage = async (url: string): Promise<string> => {
  const directory = await mkdtemp(path.join(os.tmpdir(), "sagyoba-"));
  const file = path.join(directory, "open.html");
  await writeFile(file, `<meta http-equiv="refresh" content="0;url=${url}">`, { mode: 0o600 });
  process.once("exit", () => {
    rmSync(directory, { force: true, recursive: true });
  });
  return file;
};

/** 名前だけで起動すると、今いるフォルダに仕込まれた cmd.exe が先に動くので、場所を省かずに書く。 */
const toWindowsShell = (): string =>
  path.win32.join(process.env.SystemRoot ?? String.raw`C:\Windows`, "System32", "cmd.exe");

/**
 * Mac と Linux では、動いているコマンドの引数を、同じ PC のほかのユーザーも見られる。
 * URL には合言葉が入っているので、引数に書かずに渡す。
 */
const toOpener = async (url: string): Promise<Opener> => {
  if (process.platform === "darwin") {
    return { args: ["-"], command: "osascript", input: `open location "${url}"` };
  }
  return process.platform === "win32"
    ? { args: ["/c", "start", "", url], command: toWindowsShell() }
    : { args: [await writeRedirectPage(url)], command: "xdg-open" };
};

/** 既定のブラウザで URL を開く。開くコマンドを動かせなければ onError を呼ぶ。 */
export const openBrowser = async (url: string, onError: () => void): Promise<void> => {
  const { args, command, input = "" } = await toOpener(url);
  const child = spawn(command, args, { detached: true, stdio: ["pipe", "ignore", "ignore"] });
  child.on("error", onError);
  child.stdin.on("error", () => {
    // コマンドを動かせなかったことは、上の error で知らせる。
  });
  child.stdin.end(input);
  child.unref();
};
