import { describe, expect, it } from "vite-plus/test";
import { toKeptDiagramLines } from "./diagram-file-kept-lines";
import { addMindmapBranch, removeMindmapBranches, renameMindmapBranch } from "./mindmap-editing";
import { layoutMindmap } from "./mindmap-layout";
import { generateMindmapMermaid, toMindmapCommentNames, toMindmapNames } from "./mindmap-mermaid";
import { mindmapTemplate } from "./mindmap-template";
import type { MindmapBranch, MindmapDiagram } from "./types";

const diagram = toDiagram([
  { id: "root", label: "カフェ", parentId: undefined },
  { id: "menu", label: "メニュー", parentId: "root" },
  { id: "yuzu", label: "ゆず茶", parentId: "menu" },
  { id: "shop", label: "お店", parentId: "root" },
]);

function toDiagram(branches: readonly MindmapBranch[]): MindmapDiagram {
  return {
    ...mindmapTemplate,
    createdAt: "",
    id: "map",
    mindmapModel: { branches },
    updatedAt: "",
  };
}

describe("マインドマップの編集", () => {
  it("隣に足すと、下の枝を飛ばしてすぐ後ろに入る", () => {
    const next = addMindmapBranch(diagram, {
      afterId: "menu",
      id: "news",
      label: "お知らせ",
      parentId: "root",
    });
    expect(generateMindmapMermaid(next)).toBe(
      "mindmap\n  カフェ\n    メニュー\n      ゆず茶\n    お知らせ\n    お店",
    );
  });

  it("子は、いちばん後ろに足す", () => {
    const next = addMindmapBranch(diagram, { id: "latte", label: "桜ラテ", parentId: "menu" });
    expect(generateMindmapMermaid(next)).toContain("      ゆず茶\n      桜ラテ\n    お店");
  });

  it("2つめの中心、もうない親の子、もう足した枝は足さない", () => {
    expect(addMindmapBranch(diagram, { id: "x", label: "x", parentId: undefined })).toBe(diagram);
    expect(addMindmapBranch(diagram, { id: "x", label: "x", parentId: "gone" })).toBe(diagram);
    expect(addMindmapBranch(diagram, { id: "shop", label: "x", parentId: "root" })).toBe(diagram);
  });

  it("消すと下の枝も消え、中心は消えない", () => {
    const next = removeMindmapBranches(diagram, ["root", "menu"]);
    expect(next.mindmapModel.branches.map(({ id }) => id)).toEqual(["root", "shop"]);
  });

  it("文だけを書き直す", () => {
    const next = renameMindmapBranch(diagram, { id: "shop", label: "店内" });
    expect(next.mindmapModel.branches.at(3)).toEqual({
      id: "shop",
      label: "店内",
      parentId: "root",
    });
  });

  it("同じ文の枝は、親の文と番号で呼び分ける", () => {
    const names = toMindmapNames([
      ...diagram.mindmapModel.branches,
      { id: "a", label: "お店", parentId: "menu" },
      { id: "b", label: "お店", parentId: "menu" },
    ]);
    expect([...names.values()]).toEqual([
      "カフェ",
      "メニュー",
      "ゆず茶",
      "カフェ/お店",
      "メニュー/お店",
      "メニュー/お店:2",
    ]);
  });
});

describe("マインドマップの書き方", () => {
  it("コメントの名前は、同じ文の枝が増えても変わらない", () => {
    const before = toMindmapCommentNames(diagram.mindmapModel.branches).get("shop");
    const next = addMindmapBranch(diagram, { id: "a", label: "お店", parentId: "menu" });
    expect(before).toBe("カフェ/お店");
    expect(toMindmapCommentNames(next.mindmapModel.branches).get("shop")).toBe(before);
  });

  it("形のあるかっこの端の「-」は、引用符で囲む", () => {
    const shaped = toDiagram([
      { id: "root", label: "-10度", parentId: undefined, shape: "rounded" },
    ]);
    expect(generateMindmapMermaid(shaped)).toBe('mindmap\n  ("-10度")');
  });

  it.each(["direction LR", "accTitle: 題", "accDescr: 説明"])(
    "「%s」という枝を、図の設定の行と取り違えない",
    (label) => {
      const text = `mindmap\n  カフェ\n    ${label}`;
      expect(toKeptDiagramLines(text, "mindmap", (name) => name)).toEqual({
        footer: [],
        header: [],
      });
    },
  );
});

describe("マインドマップの配置", () => {
  it("枝は親の右に並び、同じ深さの枝は重ならない", () => {
    const boxes = layoutMindmap(diagram.mindmapModel.branches);
    const [root, menu, shop] = ["root", "menu", "shop"].map((id) => toBox(boxes, id));
    expect(menu.x).toBeGreaterThanOrEqual(root.x + root.width);
    expect(shop.y).toBeGreaterThanOrEqual(menu.y + menu.height);
  });

  it("枝を足しても、中心の場所は変わらない", () => {
    const next = addMindmapBranch(diagram, { id: "n", label: "追加", parentId: "shop" });
    expect(toBox(layoutMindmap(next.mindmapModel.branches), "root")).toEqual(
      toBox(layoutMindmap(diagram.mindmapModel.branches), "root"),
    );
  });
});

function toBox(boxes: ReturnType<typeof layoutMindmap>, id: string) {
  const box = boxes.get(id);
  if (box === undefined) throw new Error(`${id} is missing`);
  return box;
}
