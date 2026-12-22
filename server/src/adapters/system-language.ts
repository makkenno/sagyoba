import type { Language } from "../shared/language.ts";

/**
 * このパソコンの言語。端末の設定（LANG など）を先に見る。
 * Windows のように設定がなければ、Node.js が知っている言語に合わせる。
 */
export const readSystemLanguage = (environment: NodeJS.ProcessEnv): Language => {
  const locale =
    [environment.LC_ALL, environment.LC_MESSAGES, environment.LANG].find(Boolean) ??
    new Intl.DateTimeFormat().resolvedOptions().locale;
  return /^ja(?:$|[^a-z])/iu.test(locale) ? "ja" : "en";
};

export const systemLanguage = readSystemLanguage(process.env);

/** 端末に出す文を、このパソコンの言語で選ぶ。 */
export const say = (texts: Readonly<Record<Language, string>>): string => texts[systemLanguage];
