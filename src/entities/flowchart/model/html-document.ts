import type { HtmlDocument } from "./markdown-types";
import { untitledImportTitles } from "./untitled-import";

const titlePattern = /<title[^>]*>(?<title>[\s\S]*?)<\/title>/iu;
const entities: Readonly<Record<string, string>> = {
  "&#39;": "'",
  "&amp;": "&",
  "&gt;": ">",
  "&lt;": "<",
  "&quot;": '"',
};

/** 同期する .html ファイルを読む。画面では見るだけで、書き換えない。 */
export function importHtmlDocument(text: string): HtmlDocument {
  const now = new Date().toISOString();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    text,
    title: readHtmlTitle(text) ?? untitledImportTitles.html,
    type: "html",
    updatedAt: now,
  };
}

function readHtmlTitle(text: string): string | undefined {
  const title = titlePattern
    .exec(text)
    ?.groups?.title.replaceAll(/&(?:#39|amp|gt|lt|quot);/gu, (entity) => entities[entity])
    .replaceAll(/\s+/gu, " ")
    .trim();
  return title === "" ? undefined : title;
}
