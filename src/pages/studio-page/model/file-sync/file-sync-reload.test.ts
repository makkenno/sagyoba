import { describe, expect, it } from "vite-plus/test";
import { setup, toFile, toFiles } from "./file-sync-test-session";

describe("reloading before the server answers a write", () => {
  it("does not ask which one to use when the file already has the edit", async () => {
    const before = setup();
    await before.open();
    before.move(40);
    const written = "A,B\n  %% layout A 40 0\n  %% layout B 300 0\n";
    expect(before.state.writes.map(({ text }) => text)).toStrictEqual([written]);

    const after = setup(before.records, before.read());
    await after.session.receiveFiles(toFiles("dir", [toFile("r2", written)]), []);

    expect(after.state.problem).toBeUndefined();
    expect(after.state.writes).toStrictEqual([]);
    after.move(80);
    expect(after.state.writes.map(({ baseRevision }) => baseRevision)).toStrictEqual(["r2"]);
  });

  it("still asks when the file has another change", async () => {
    const before = setup();
    await before.open();
    before.move(40);

    const after = setup(before.records, before.read());
    const theirs = "A,B,C\n  %% layout A 0 0\n  %% layout B 300 0\n";
    await after.session.receiveFiles(toFiles("dir", [toFile("r2", theirs)]), []);

    expect(after.state.problem?.kind).toBe("conflict");
    expect(after.ids()).toStrictEqual(["A", "B"]);
    expect(after.state.writes).toStrictEqual([]);
  });
});
