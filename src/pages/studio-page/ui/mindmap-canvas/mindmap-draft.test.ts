import { expect, it } from "vite-plus/test";
import {
  generateDiagramMermaid,
  mindmapTemplate,
  removeMindmapBranches,
  renameMindmapBranch,
  type MindmapDiagram,
} from "../../../../entities/flowchart";
import { applyDraft, toAncestorIds, type MindmapDraft } from "./mindmap-draft";

const diagram: MindmapDiagram = {
  ...mindmapTemplate,
  createdAt: "",
  id: "map",
  mindmapModel: {
    branches: [
      { id: "root", label: "カフェ", parentId: undefined },
      { id: "menu", label: "メニュー", parentId: "root" },
      { id: "tea", label: "お茶", parentId: "menu" },
    ],
  },
  updatedAt: "",
};

const draft: MindmapDraft = {
  ancestorIds: toAncestorIds(diagram, "tea"),
  id: "new",
  isNew: true,
  label: "ゆず茶",
  parentId: "tea",
  returnId: "tea",
};

it("親が消えたら、残っているいちばん近い親の下に入れる", () => {
  const changed = removeMindmapBranches(diagram, ["tea"]);
  expect(generateDiagramMermaid(applyDraft(changed, draft))).toBe(
    "mindmap\n  カフェ\n    メニュー\n      ゆず茶",
  );
});

it("書き直す枝が消えたら、書いた文を新しい枝として残す", () => {
  const changed = removeMindmapBranches(diagram, ["tea"]);
  const rename = { ...draft, ancestorIds: ["menu", "root"], id: "tea", isNew: false };
  expect(generateDiagramMermaid(applyDraft(changed, rename))).toContain("      ゆず茶");
});

it("同じ編集を2回当てても、枝は1つのまま", () => {
  const once = applyDraft(diagram, draft);
  expect(applyDraft(once, draft)).toBe(once);
  const renamed = renameMindmapBranch(once, { id: "new", label: "別の文" });
  expect(applyDraft(renamed, draft)).toBe(renamed);
});
