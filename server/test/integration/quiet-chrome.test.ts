import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { describe, expect, it, onTestFinished } from "vite-plus/test";
import { toQuietLaunch } from "../e2e/quiet-chrome.ts";

/** 出力先を引き継ぐプログラムを残して、先に終わる。自動更新を動かした Chrome と同じ。 */
const fakeChrome = `#!/bin/sh
sleep 60 &
printf '%s\\n' "$!" "$*" > "$(dirname "$0")/started"
`;

// Mac の Chrome のための起動のしかたで、シェルのスクリプトを使う。
describe.skipIf(process.platform === "win32")("確認に使う Chrome の起動", () => {
  it("Chrome が残したプログラムを待たずに、Chrome が終わったと分かる", async () => {
    const folder = await mkdtemp(path.join(tmpdir(), "quiet-chrome-"));
    const chromePath = path.join(folder, "Google Chrome");
    await writeFile(chromePath, fakeChrome, { mode: 0o755 });
    const { env, executablePath } = toQuietLaunch(chromePath);

    // Playwright と同じように、出力をパイプで受け取り、close を待つ。
    const chrome = spawn(executablePath, ["--headless", "a b"], { env, stdio: "pipe" });
    const closed = once(chrome, "close", { signal: AbortSignal.timeout(3000) });
    await once(chrome, "exit");
    const started = await readFile(path.join(folder, "started"), "utf-8");
    const [left, givenArguments] = started.split("\n");
    onTestFinished(() => {
      process.kill(Number(left));
    });

    expect(givenArguments).toBe("--headless a b");
    await expect(closed).resolves.toStrictEqual([0, null]);
  });
});
