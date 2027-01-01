import { spawnSync } from "node:child_process";
import type { ChildProcess } from "node:child_process";
import { accessSync, constants } from "node:fs";
import path from "node:path";
import { toWindowsSystemPath } from "../../../adapters/windows-system.ts";

/** 起動のしかた。isVerbatim なら、引数を Node.js に囲み直させず、そのまま渡す。 */
interface Launch {
  readonly args: readonly string[];
  readonly command: string;
  readonly isVerbatim: boolean;
}

const isExecutable = (file: string): boolean => {
  try {
    accessSync(file, constants.X_OK);
    return true;
  } catch {
    return false;
  }
};

/**
 * Windows で、公式のインストーラー、npm、WinGet がコマンドを置く場所。
 * Claude Code のインストーラーは PATH に足さず、ほかも端末を開き直すまで PATH に出ないので、PATH の後に探す。
 */
const toWindowsInstallFolders = (): readonly string[] => {
  const { APPDATA, LOCALAPPDATA, USERPROFILE } = process.env;
  const places: readonly (readonly [string | undefined, string])[] = [
    [USERPROFILE, String.raw`.local\bin`],
    [LOCALAPPDATA, String.raw`Programs\OpenAI\Codex\bin`],
    [LOCALAPPDATA, String.raw`agy\bin`],
    [APPDATA, "npm"],
    [LOCALAPPDATA, String.raw`Microsoft\WinGet\Links`],
  ];
  return places.flatMap(([base, folder]) =>
    base === undefined ? [] : [path.win32.join(base, folder)],
  );
};

/**
 * Windows でコマンドを探す場所。同じフォルダでは、直に起動できる .exe を先に使う。
 * 相対の場所は、開いたフォルダに仕込まれたものを動かさないように外す。
 * " と % は、cmd.exe に渡すと囲みや変数として読まれるので外す。
 */
const toWindowsFiles = (command: string, searchPath: string): readonly string[] =>
  [...searchPath.split(path.win32.delimiter), ...toWindowsInstallFolders()]
    .map((folder) => folder.trim().replace(/^"(?<inner>.*)"$/u, "$<inner>"))
    .filter((folder) => path.win32.isAbsolute(folder) && !/["%]/u.test(folder))
    .flatMap((folder) =>
      [".exe", ".cmd"].map((extension) => path.win32.join(folder, `${command}${extension}`)),
    );

const toPosixFiles = (command: string, searchPath: string): readonly string[] =>
  searchPath
    .split(path.posix.delimiter)
    .filter((folder) => folder !== "")
    .map((folder) => path.posix.join(folder, command));

/** コマンドのファイルを探す。Windows では、PATH の後に標準のインストール先も見る。なければ undefined。 */
export const findCommand = (
  command: string,
  platform: NodeJS.Platform = process.platform,
  canRun: (file: string) => boolean = isExecutable,
): string | undefined => {
  const searchPath = process.env.PATH ?? "";
  const files =
    platform === "win32" ? toWindowsFiles(command, searchPath) : toPosixFiles(command, searchPath);
  return files.find((file) => canRun(file));
};

/** cmd.exe が、命令や区切りとして読まない文字だけの引数。 */
const plainArgument = /^[\w.:/@[\]=-]+$/u;

/**
 * 見つけたファイルの起動のしかた。
 * npm で入れた .cmd は、Node.js から直に起動できないので、cmd.exe に渡す。
 * .cmd の中で引数がもう一度読まれ、囲んでも安全にできないので、危ない文字があれば undefined。
 */
export const toLaunch = (file: string, args: readonly string[]): Launch | undefined => {
  if (!file.toLowerCase().endsWith(".cmd")) {
    return { args, command: file, isVerbatim: false };
  }
  return args.every((argument) => plainArgument.test(argument))
    ? {
        args: ["/d", "/s", "/c", `""${file}" ${args.join(" ")}"`],
        command: toWindowsSystemPath("cmd.exe"),
        isVerbatim: true,
      }
    : undefined;
};

/** AI を止める。Windows では、.cmd から動いた AI や、AI が動かしたコマンドが残らないよう、子まで止める。 */
export const killAi = (child: ChildProcess): void => {
  if (process.platform !== "win32" || child.pid === undefined) {
    child.kill();
    return;
  }
  // もう終わっていれば、同じ番号を使い始めた別のものを止めない。
  if (child.exitCode !== null) {
    return;
  }
  // サーバーが終わるときにも呼ぶので、止め終わるまで待つ。
  const { status } = spawnSync(
    toWindowsSystemPath("taskkill.exe"),
    ["/pid", String(child.pid), "/t", "/f"],
    { stdio: "ignore", timeout: 5000, windowsHide: true },
  );
  if (status !== 0) {
    child.kill();
  }
};
