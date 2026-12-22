import en from "./en.json";

/** 設定で選ぶ言語。auto は、ブラウザの言語に合わせる。 */
export type LanguageSetting = "auto" | "en" | "ja";

const storageKey = "sagyoba.language";

/** 画面の言語。開いているあいだは変わらないので、部品の外の定数でも t を使える。 */
export const language = toLanguage(readLanguageSetting());

/**
 * 画面に出す文。日本語の文をそのまま鍵にし、英語は en.json から引く。
 * {0} には値が入る。{0|state|states} は、値と、1のときとそれ以外のときの語になる。
 */
export function t(
  key: keyof typeof en,
  ...values: readonly (number | string | undefined)[]
): string {
  // HTML に埋め込む図には英語を入れないので、ないときは日本語を出す。
  const text: string = language === "en" ? ((en as Partial<typeof en>)[key] ?? key) : key;
  return text.replaceAll(
    /\{(?<index>\d)(?:\|(?<one>[^|}]*)\|(?<many>[^}]*))?\}/gu,
    (_, index: string, one?: string, many?: string) => {
      const value = values[Number(index)] ?? "";
      if (one === undefined) return String(value);
      return `${value} ${Number(value) === 1 ? one : many}`;
    },
  );
}

export function readLanguageSetting(): LanguageSetting {
  try {
    const value = globalThis.localStorage?.getItem(storageKey);
    return value === "en" || value === "ja" ? value : "auto";
  } catch {
    return "auto";
  }
}

/** 言語を変え、画面を読み直す。 */
export function changeLanguage(setting: LanguageSetting): void {
  window.localStorage.setItem(storageKey, setting);
  window.location.reload();
}

function toLanguage(setting: LanguageSetting): "en" | "ja" {
  if (setting !== "auto") return setting;
  // 画面のない所（テストやコマンド）では、パソコンの設定で結果が変わらないようにする。
  return typeof document === "undefined" || navigator.language.startsWith("ja") ? "ja" : "en";
}
