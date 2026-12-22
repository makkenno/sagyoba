/** この PC の中から開いたページか。名前を 127.0.0.1 に向けた外のサイト（DNS リバインディング）を断る。 */
export const isLocalHost = (host: unknown): boolean =>
  typeof host === "string" && /^(?:127\.0\.0\.1|localhost)(?::\d+)?$/u.test(host);
