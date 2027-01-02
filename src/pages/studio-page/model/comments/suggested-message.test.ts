import { expect, it } from "vite-plus/test";
import { parseCommentLog } from "#shared/comment-log.ts";
import { CommentLinesSchema, ElementNameSchema } from "#shared/values.ts";
import { DelayedCommentSchema, type DelayedComment } from "#shared/delayed-comments.ts";
import type { DiagramElements } from "../diagram-elements";
import { findFirstMessage, findSuggestedMessage } from "./suggested-message";

const question = { by: "user", id: "c-1", text: "どう思う？" };
const answer = { by: "ai", id: "a-1", reply: "c-1", suggest: "進めて", text: "進めますか？" };

function find(...lines: readonly object[]) {
  const text = lines.map((line) => JSON.stringify(line)).join("\n");
  return findSuggestedMessage(parseCommentLog(CommentLinesSchema.parse(text)).threads[0]);
}

it("finds the suggestion of the last reply by AI", () => {
  expect(find(question, answer)).toEqual({ id: "a-1", text: "進めて" });
  expect(find(question, answer, { ...answer, id: "a-2", suggest: undefined })).toBeUndefined();
});

it("has no suggestion after the person wrote or resolved the thread", () => {
  expect(find(question, answer, { by: "user", reply: "c-1", text: "待って" })).toBeUndefined();
  expect(find(question, answer, { resolve: "c-1" })).toBeUndefined();
  expect(find({ ...question, suggest: "進めて" })).toBeUndefined();
});

it.each(["", "2行\nある", "見えない\u200B文字", "長".repeat(61), 1])(
  "keeps the reply but drops a suggestion that cannot be shown in full: %j",
  (suggest) => {
    expect(find(question, { ...answer, suggest })).toBeUndefined();
    const text = [question, { ...answer, suggest }].map((line) => JSON.stringify(line)).join("\n");
    const { threads } = parseCommentLog(CommentLinesSchema.parse(text));
    expect(threads[0]?.messages).toHaveLength(2);
  },
);

const cards: DiagramElements = {
  boxes: ["検索", "画面"].map((name) => ({ id: `${name}#0`, label: name, name })),
  groups: [],
  isKanban: true,
  links: [],
};
const search = ElementNameSchema.parse("検索");
const readThreads = (...lines: readonly object[]) =>
  parseCommentLog(CommentLinesSchema.parse(lines.map((line) => JSON.stringify(line)).join("\n")))
    .threads;
const later: DelayedComment = DelayedCommentSchema.parse({
  id: "c-2",
  name: "a.md",
  place: { kind: "start", on: "検索" },
  sendAt: "2099-01-31T00:00:00Z",
  text: "朝に見て",
});

it("suggests the first message only for a kanban card without comments", () => {
  const none = { delayed: [], threads: [] };
  expect(findFirstMessage(cards, none, search)).toEqual({ id: "検索#0", text: "対応して" });
  expect(findFirstMessage({ ...cards, isKanban: false }, none, search)).toBeUndefined();
  expect(findFirstMessage(cards, none, ElementNameSchema.parse("消したカード"))).toBeUndefined();

  const other = readThreads({ ...question, on: "画面" });
  expect(findFirstMessage(cards, { delayed: [], threads: other }, search)).toBeDefined();
  const own = readThreads({ ...question, on: "検索" }, { resolve: "c-1" });
  expect(findFirstMessage(cards, { delayed: [], threads: own }, search)).toBeUndefined();
  expect(findFirstMessage(cards, { delayed: [later], threads: [] }, search)).toBeUndefined();
});
