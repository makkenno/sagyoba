import { mkdtemp, readdir, readFile, rm, stat, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { toCommentPath } from "#shared/sync-protocol.ts";
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test";
import { addTutorials } from "../../src/bootstrap/first-run.ts";
import { tutorialNames } from "../../src/modules/guide/public.ts";

let directory = "";

describe("tutorials", () => {
  beforeEach(async () => {
    directory = await mkdtemp(path.join(os.tmpdir(), "tutorial-"));
  });

  afterEach(async () => {
    await rm(directory, { force: true, recursive: true });
  });

  it("is added to a new folder once, and does not come back after it is removed", async () => {
    const folder = path.join(directory, "diagrams");
    await addTutorials(folder, "ja");
    const { board, diagram, material } = tutorialNames.ja;
    const names = [board, diagram, material];
    await expect(readdir(folder)).resolves.toStrictEqual(expect.arrayContaining(names));
    await Promise.all(
      names.map(async (name) => {
        await rm(path.join(folder, name));
      }),
    );
    await addTutorials(folder, "ja");
    await expect(readdir(folder)).resolves.toStrictEqual([".sagyoba"]);
  });

  it("makes the first tutorial the newest, so that the list shows them in order", async () => {
    await addTutorials(directory, "ja");
    const { board, diagram, material } = tutorialNames.ja;
    const times = await Promise.all(
      [material, board, diagram].map(async (name) => {
        const { mtimeMs } = await stat(path.join(directory, name));
        return mtimeMs;
      }),
    );
    expect(times).toStrictEqual([...new Set(times)].toSorted((one, other) => one - other));
  });

  it.each([
    { language: "en", quote: "Things to ask for" },
    { language: "ja", quote: "頼み方の例" },
  ] as const)("puts the $language material comment on words that appear once", async (row) => {
    await addTutorials(directory, row.language);
    const name = tutorialNames[row.language].material;
    const log = await readFile(path.join(directory, toCommentPath(name)), "utf-8");
    const note = await readFile(path.join(directory, name), "utf-8");
    expect(log).toContain(`"on":{"quote":"${row.quote}"}`);
    expect(note.split(row.quote)).toHaveLength(2);
  });

  it.each([
    { card: "Decide how to sort the search results", language: "en" },
    { card: "検索結果の並び順を決める", language: "ja" },
  ] as const)("puts the $language board comment on a card that appears once", async (row) => {
    await addTutorials(directory, row.language);
    const name = tutorialNames[row.language].board;
    const log = await readFile(path.join(directory, toCommentPath(name)), "utf-8");
    const board = await readFile(path.join(directory, name), "utf-8");
    expect(log).toContain(`"on":"${row.card}"`);
    expect(board.split(`\n- [ ] ${row.card}\n`)).toHaveLength(2);
    expect(board).toMatch(/^# .+\n\n<!-- sagyoba-mode: kanban -->\n/u);
  });

  it.each([
    { label: "No", language: "en" },
    { label: "ない", language: "ja" },
  ] as const)("puts the $language question on a line of the diagram", async (row) => {
    await addTutorials(directory, row.language);
    const name = tutorialNames[row.language].diagram;
    const log = await readFile(path.join(directory, toCommentPath(name)), "utf-8");
    const diagram = await readFile(path.join(directory, name), "utf-8");
    expect(log).toContain(`"on":{"from":"stock","label":"${row.label}","to":"ship"}`);
    expect(diagram).toContain(`stock -->|${row.label}| ship`);
  });

  it.each(["en", "ja"] as const)("lists the %s files in the order of their numbers", (language) => {
    // 画面は更新の新しい順に並べるが、名前も、逆順にすると番号の順になるようにそろえる。
    const { board, diagram, material } = tutorialNames[language];
    expect([board, diagram, material].toSorted().toReversed()).toStrictEqual([
      diagram,
      board,
      material,
    ]);
  });

  it("leaves a folder that already has files alone", async () => {
    await writeFile(path.join(directory, "notes.txt"), "x");
    await addTutorials(directory, "en");
    await expect(readdir(directory)).resolves.toStrictEqual(["notes.txt"]);
  });
});
