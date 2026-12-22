import { describe, expect, it } from "vite-plus/test";
import { FileRevisionSchema, FileTextSchema, SyncedFileNameSchema } from "#shared/values.ts";
import { hasConflict } from "./has-conflict.ts";

const current = FileRevisionSchema.parse("1");

const old = FileRevisionSchema.parse("0");

const file = {
  name: SyncedFileNameSchema.parse("a.mmd"),
  revision: current,
  text: FileTextSchema.parse("one"),
};

describe("conflicts", () => {
  it("allows an edit of the current revision, and a new file", () => {
    expect(hasConflict(file, { baseRevision: current })).toBeFalsy();
    expect(hasConflict(undefined, {})).toBeFalsy();
  });

  it("finds a file that was changed, removed, or created elsewhere", () => {
    expect(hasConflict(file, { baseRevision: old })).toBeTruthy();
    expect(hasConflict(undefined, { baseRevision: current })).toBeTruthy();
    expect(hasConflict(file, {})).toBeTruthy();
  });
});
