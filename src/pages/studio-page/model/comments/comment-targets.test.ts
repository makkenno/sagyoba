import { expect, it } from "vite-plus/test";
import {
  addMindmapBranch,
  mindmapTemplate,
  removeMindmapBranches,
  renameMindmapBranch,
  type MindmapDiagram,
} from "../../../../entities/flowchart";
import { toDiagramElements } from "../diagram-elements";
import { findCommentedId, toCommentTarget } from "./comment-targets";

const diagram: MindmapDiagram = {
  ...mindmapTemplate,
  createdAt: "",
  id: "map",
  mindmapModel: {
    branches: [
      { id: "root", label: "計画", parentId: undefined },
      { id: "a", label: "案A", parentId: "root" },
      { id: "b", label: "案B", parentId: "root" },
      { id: "cost", label: "費用", parentId: "b" },
    ],
  },
  updatedAt: "",
};
const target = toCommentTarget(toDiagramElements(diagram), "cost");
const withSameText = addMindmapBranch(diagram, { id: "other", label: "費用", parentId: "a" });

it("同じ文の枝が前に増えても、コメントは元の枝に付いたまま", () => {
  expect(target).toBe("案B/費用");
  expect(findCommentedId(toDiagramElements(withSameText), target)).toBe("cost");
});

it("親の文が変わっても、同じ文の枝が1つなら付いたまま", () => {
  const renamed = renameMindmapBranch(diagram, { id: "b", label: "別の案" });
  expect(findCommentedId(toDiagramElements(renamed), target)).toBe("cost");
});

it("コメントを付けた枝が消えたら、同じ文の別の枝には付けない", () => {
  const removed = removeMindmapBranches(withSameText, ["cost"]);
  expect(findCommentedId(toDiagramElements(removed), target)).toBeUndefined();
});

it("どの枝か決められないときは、別の枝に付けない", () => {
  const renamed = renameMindmapBranch(withSameText, { id: "b", label: "別の案" });
  expect(findCommentedId(toDiagramElements(renamed), target)).toBeUndefined();
});
