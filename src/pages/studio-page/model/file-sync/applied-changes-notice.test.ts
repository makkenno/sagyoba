import { afterEach, beforeEach, expect, it, vi } from "vite-plus/test";
import { createAppliedChangesNotice, type AppliedChanges } from "./applied-changes-notice";

const applied: AppliedChanges = {
  changes: { added: 1, changed: 0, edgeIds: [], groupIds: [], nodeIds: ["a"], removed: 0 },
  id: "a",
};

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

it("closes after a while, counted from the last change", () => {
  const onChange = vi.fn<(applied?: AppliedChanges) => void>();
  const notice = createAppliedChangesNotice(onChange);
  notice.show(applied);
  vi.advanceTimersByTime(5000);
  notice.show(applied);
  vi.advanceTimersByTime(5000);
  expect(onChange.mock.lastCall).toStrictEqual([applied]);
  vi.advanceTimersByTime(1000);
  expect(onChange.mock.lastCall).toStrictEqual([]);
});

it("stays while the user is about to press its button, even if more changes arrive", () => {
  const onChange = vi.fn<(applied?: AppliedChanges) => void>();
  const notice = createAppliedChangesNotice(onChange);
  notice.show(applied);
  notice.hold();
  notice.show(applied);
  vi.advanceTimersByTime(60_000);
  expect(onChange.mock.lastCall).toStrictEqual([applied]);
  notice.release();
  vi.advanceTimersByTime(6000);
  expect(onChange.mock.lastCall).toStrictEqual([]);
});

it("tells that the diagram was edited after the changes, and still closes", () => {
  const onChange = vi.fn<(applied?: AppliedChanges) => void>();
  const notice = createAppliedChangesNotice(onChange);
  notice.markEdited("a");
  expect(onChange).not.toHaveBeenCalled();
  notice.show(applied);
  notice.hold();
  notice.markEdited("b");
  expect(onChange.mock.lastCall).toStrictEqual([applied]);
  notice.markEdited("a");
  expect(onChange.mock.lastCall).toStrictEqual([{ ...applied, isEdited: true }]);
  vi.advanceTimersByTime(6000);
  expect(onChange.mock.lastCall).toStrictEqual([]);
});
