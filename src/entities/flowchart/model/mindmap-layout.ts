import { countLabelLines, measureLabelText } from "./flowchart-label-wrap";
import { toMindmapChildren } from "./mindmap-tree";
import type { MindmapBranch } from "./types";

export type MindmapBox = {
  readonly height: number;
  readonly width: number;
  readonly x: number;
  readonly y: number;
};

/** 枝の箱の大きさ。キャンバスの CSS（.mindmap-branch）と合わせる。 */
const textScale = 14 / 13;
const lineHeight = 20;
const maxTextWidth = 260;
const minWidth = 64;
/** 左右の余白と線に、幅の見積もりのずれの分を足す。 */
const horizontalSpace = 34;
const verticalSpace = 14;
const columnGap = 46;
const rowGap = 14;

type Children = ReturnType<typeof toMindmapChildren>;

/**
 * 中心を左に置き、枝を右へ広げて並べる。位置は保存せず、いつも中身から決める。
 * 中心の真ん中を原点にするので、枝を足しても中心は動かない。
 */
export function layoutMindmap(branches: readonly MindmapBranch[]): ReadonlyMap<string, MindmapBox> {
  const children = toMindmapChildren(branches);
  const heights = toSubtreeHeights(branches, children);
  const boxes = new Map<string, MindmapBox>();
  const root = branches.find(({ parentId }) => parentId === undefined);
  if (root === undefined) return boxes;
  const center = place(root, { x: 0, y: 0 }, { boxes, children, heights });
  const middle = center.y + center.height / 2;
  return new Map([...boxes].map(([id, box]) => [id, { ...box, y: box.y - middle }] as const));
}

/** 枝と、その下の枝を並べるのに要る高さ。 */
function toSubtreeHeights(
  branches: readonly MindmapBranch[],
  children: Children,
): ReadonlyMap<string, number> {
  const heights = new Map<string, number>();
  // 枝は親より後に並んでいるので、後ろから見ると、子の高さが先に決まる。
  for (const branch of branches.toReversed()) {
    const below = sumHeights(children.get(branch.id) ?? [], heights);
    heights.set(branch.id, Math.max(toSize(branch).height, below));
  }
  return heights;
}

function sumHeights(
  branches: readonly MindmapBranch[],
  heights: ReadonlyMap<string, number>,
): number {
  return branches.reduce(
    (sum, { id }, index) => sum + (heights.get(id) ?? 0) + (index === 0 ? 0 : rowGap),
    0,
  );
}

/** 枝の下の枝を先に並べ、いちばん上の子と下の子の真ん中に枝を置く。 */
function place(
  branch: MindmapBranch,
  start: { readonly x: number; readonly y: number },
  context: {
    readonly boxes: Map<string, MindmapBox>;
    readonly children: Children;
    readonly heights: ReadonlyMap<string, number>;
  },
): MindmapBox {
  const { boxes, heights } = context;
  const size = toSize(branch);
  const height = heights.get(branch.id) ?? size.height;
  const children = context.children.get(branch.id) ?? [];
  let y = start.y + (height - sumHeights(children, heights)) / 2;
  const placed = children.map((child) => {
    const box = place(child, { x: start.x + size.width + columnGap, y }, context);
    y += (heights.get(child.id) ?? 0) + rowGap;
    return box;
  });
  const middle = toMiddle(placed) ?? start.y + height / 2;
  // 子の大きさが偏っていても、ほかの枝の場所にはみ出さない。
  const top = Math.min(Math.max(middle - size.height / 2, start.y), start.y + height - size.height);
  const box = { ...size, x: start.x, y: top };
  boxes.set(branch.id, box);
  return box;
}

function toMiddle(boxes: readonly MindmapBox[]): number | undefined {
  const first = boxes.at(0);
  const last = boxes.at(-1);
  if (first === undefined || last === undefined) return undefined;
  return (first.y + first.height / 2 + last.y + last.height / 2) / 2;
}

function toSize({ label }: MindmapBranch): { readonly height: number; readonly width: number } {
  const lines = label.split("\n").map((line) => measureLabelText(line) * textScale);
  const textWidth = Math.min(maxTextWidth, Math.max(0, ...lines));
  return {
    height: countLabelLines(label, maxTextWidth / textScale) * lineHeight + verticalSpace,
    width: Math.max(minWidth, Math.ceil(textWidth) + horizontalSpace),
  };
}
