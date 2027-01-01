import path from "node:path";

/** 名前だけで起動すると、今いるフォルダに仕込まれた同じ名前のものが先に動くので、場所を省かずに書く。 */
export const toWindowsSystemPath = (name: string): string =>
  path.win32.join(process.env.SystemRoot ?? String.raw`C:\Windows`, "System32", name);
