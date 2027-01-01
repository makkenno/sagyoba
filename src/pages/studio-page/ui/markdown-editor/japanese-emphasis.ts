import { InlineContext, type MarkdownConfig } from "@lezer/markdown";

const asterisk = 42;
const japanese = /[\p{scx=Han}\p{scx=Hiragana}\p{scx=Katakana}\p{scx=Hangul}\uFF01-\uFF60]/u;

/**
 * 「これは**「太字」**です」のように、印の内側がカッコや記号でも、太字と斜体にする。
 * Markdown の決まりは単語を空白で区切る言葉に合わせてあり、そのままでは印が文字として残る。
 */
export const japaneseEmphasis: MarkdownConfig = {
  parseInline: [
    {
      before: "Emphasis",
      name: "JapaneseEmphasis",
      parse: (context, next, start) => {
        if (next !== asterisk) return -1;
        let end = start + 1;
        while (context.char(end) === asterisk) end += 1;
        const before = context.slice(start - 1, start);
        const after = context.slice(end, end + 1);
        // 日本語ととなり合わない印は、もとの決まりで読む。
        if (!japanese.test(before) && !japanese.test(after)) return -1;
        const canOpen = after.trim() !== "";
        const canClose = before.trim() !== "";
        return context.addDelimiter(InlineContext.emphasisAsterisk, start, end, canOpen, canClose);
      },
    },
  ],
};
