import { describe, expect, it } from "vite-plus/test";
import { AnswersSchema, type SyncedAnswers } from "#shared/sync-protocol.ts";
import { SyncedFileNameSchema } from "#shared/values.ts";
import { createAnswerStore } from "./answer-store";

const name = SyncedFileNameSchema.parse("page.html");
const toAnswers = (answers: unknown): SyncedAnswers => ({
  answers: AnswersSchema.parse(answers),
  name,
});

function setup() {
  const state = { isConnected: true, sent: [] as SyncedAnswers[] };
  const store = createAnswerStore((answers) => {
    if (state.isConnected) state.sent.push(answers);
    return state.isConnected;
  });
  return { state, store };
}

describe("answers in an HTML page", () => {
  it("sends only the change and keeps the other answers", () => {
    const { state, store } = setup();
    store.receiveAll([toAnswers({ a: true, b: "x" })]);
    store.write(toAnswers({ b: "y" }));
    expect(state.sent).toEqual([toAnswers({ b: "y" })]);
    expect(store.read(name)).toEqual({ a: true, b: "y" });
  });

  it("sends the answers made while disconnected after reconnecting", () => {
    const { state, store } = setup();
    state.isConnected = false;
    store.write(toAnswers({ a: true }));
    store.write(toAnswers({ b: "x" }));
    expect(store.read(name)).toEqual({ a: true, b: "x" });

    state.isConnected = true;
    store.receiveAll([toAnswers({ a: false, c: "kept" })]);
    expect(state.sent).toEqual([toAnswers({ a: true, b: "x" })]);
    expect(store.read(name)).toEqual({ a: true, b: "x", c: "kept" });
    store.receiveAll([]);
    expect(state.sent).toHaveLength(1);
  });
});
