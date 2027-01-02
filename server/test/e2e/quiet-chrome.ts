import path from "node:path";

interface QuietLaunch {
  readonly env: NodeJS.ProcessEnv;
  readonly executablePath: string;
}

/**
 * 端末への出力を捨てて Chrome を起動する、Playwright の設定。
 *
 * Mac の Google Chrome は、起動の少し後に自動更新のプログラム（GoogleUpdater）を動かす。
 * これは Chrome の出力先を引き継ぎ、Chrome が終わった後も数分残る。Playwright は出力先が閉じるのを待つので、
 * そのままだと browser.close() が終わらない。
 */
export const toQuietLaunch = (chromePath: string): QuietLaunch => ({
  env: { ...process.env, E2E_CHROME_PATH: chromePath },
  executablePath: path.join(import.meta.dirname, "quiet-chrome.sh"),
});
