import { describe, expect, it } from "vite-plus/test";
import { canRemoveSequenceItems, removeSequenceItems } from "./sequence-items-removal";
import type { SequenceDiagram } from "./types";

const message = (id: string, order: number, from: string, to: string, parentId?: string) =>
  ({
    fromParticipantId: from,
    id,
    label: id,
    order,
    parentId,
    toParticipantId: to,
    type: "sync",
  }) as const;

const baseDiagram: SequenceDiagram = {
  createdAt: "2026-01-01T00:00:00.000Z",
  extensions: [
    {
      id: "loop",
      kind: "loop",
      label: "くり返す",
      order: 2,
      participantId: "a",
      secondParticipantId: "d",
    },
    { id: "note", kind: "note", label: "覚え書き", order: 5, participantId: "a" },
  ],
  id: "sequence",
  messages: [
    message("first", 1, "a", "b"),
    message("inside", 3, "a", "b", "loop"),
    message("inside-too", 4, "c", "d", "loop"),
    message("last", 6, "b", "c"),
  ],
  participants: [
    // 左からの順は order で決まる。配列の順とは違えておく。
    { id: "d", label: "D", order: 4 },
    { id: "a", label: "A", order: 1 },
    { id: "b", label: "B", order: 2 },
    { id: "c", label: "C", order: 3 },
  ],
  title: "Sequence",
  type: "sequence",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

const toParticipants = (...ids: readonly string[]) =>
  ids.map((id) => ({ id, kind: "participant" }) as const);
const toIds = (items: readonly { readonly id: string }[] | undefined) =>
  (items ?? []).map(({ id }) => id).toSorted();

describe("removing several items of a sequence diagram", () => {
  it("removes messages, notes and participants together", () => {
    const removed = removeSequenceItems(baseDiagram, [
      { id: "first", kind: "message" },
      { id: "note", kind: "note" },
      { id: "d", kind: "participant" },
    ]);

    expect(toIds(removed.messages)).toEqual(["inside", "last"]);
    expect(toIds(removed.extensions)).toEqual(["loop"]);
    expect(toIds(removed.participants)).toEqual(["a", "b", "c"]);
  });

  it("keeps the messages in a removed frame unless they are selected too", () => {
    const removed = removeSequenceItems(baseDiagram, [
      { id: "loop", kind: "fragment" },
      { id: "inside", kind: "message" },
    ]);

    expect(toIds(removed.extensions)).toEqual(["note"]);
    expect(toIds(removed.messages)).toEqual(["first", "inside-too", "last"]);
    expect(removed.messages.every(({ parentId }) => parentId === undefined)).toBe(true);
  });

  it("keeps the two leftmost participants when all are selected", () => {
    const removed = removeSequenceItems(baseDiagram, toParticipants("d", "c", "b", "a"));

    expect(toIds(removed.participants)).toEqual(["a", "b"]);
    expect(toIds(removed.messages)).toEqual(["first", "inside"]);
  });

  it("keeps the leftmost selected participant beside the one that is not selected", () => {
    const removed = removeSequenceItems(baseDiagram, toParticipants("a", "b", "c"));

    expect(toIds(removed.participants)).toEqual(["a", "d"]);
  });

  it("returns the same diagram when only two participants are left to remove", () => {
    const two = removeSequenceItems(baseDiagram, toParticipants("c", "d"));

    expect(removeSequenceItems(two, toParticipants("a", "b"))).toBe(two);
  });

  it("tells whether anything can be removed", () => {
    const two = removeSequenceItems(baseDiagram, toParticipants("c", "d"));

    expect(canRemoveSequenceItems(baseDiagram, toParticipants("a", "b", "c", "d"))).toBe(true);
    expect(canRemoveSequenceItems(two, toParticipants("a", "b"))).toBe(false);
    expect(
      canRemoveSequenceItems(two, [...toParticipants("a"), { id: "first", kind: "message" }]),
    ).toBe(true);
  });
});
