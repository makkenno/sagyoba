/**
 * テキストをクリップボードに書く。書けなければ false を返す。
 * file:// で開いたページや古いブラウザでは使えないことがあるので、呼ぶ側でテキスト欄を出す。
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (typeof navigator.clipboard?.writeText !== "function") return false;
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}
