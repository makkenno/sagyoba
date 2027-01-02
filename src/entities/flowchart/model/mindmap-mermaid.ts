import { toMindmapBrackets } from "./mindmap-shapes";
import { toMindmapAncestors } from "./mindmap-tree";
import type { MindmapBranch, MindmapDiagram } from "./types";

/** 引用符で囲まずに書ける文。「mindmap」で始まる文は、図の種類の行として読まれる。 */
const plainPattern =
  /^(?!mindmap)(?!:)[^\s()[\]{}"`<>&#;%\\](?:[^\n()[\]{}"`<>&#;%\\]*[^\s()[\]{}"`<>&#;%\\])?$/iu;

export function generateMindmapMermaid(diagram: MindmapDiagram): string {
  const { branches } = diagram.mindmapModel;
  return [
    "mindmap",
    ...branches.flatMap((branch) => {
      const indent = "  ".repeat(toMindmapAncestors(branches, branch).length + 1);
      return toMindmapLines(branch).map((line) => `${indent}${line}`);
    }),
  ].join("\n");
}

/** 枝の行と、その枝に付いたアイコンと class の行。字下げは付けない。 */
export function toMindmapLines(branch: MindmapBranch): readonly string[] {
  return [
    toMindmapText(branch),
    ...(branch.icon === undefined ? [] : [`::icon(${branch.icon})`]),
    ...(branch.className === undefined ? [] : [`:::${branch.className}`]),
  ];
}

function toMindmapText({ label, shape, textId = "" }: MindmapBranch): string {
  const isPlain = plainPattern.test(label);
  const brackets = toMindmapBrackets(shape);
  if (brackets === undefined && textId === "" && isPlain) return label;
  const [open, close] = brackets ?? ["[", "]"];
  // `(-` と `-)` は、別の形のかっことして読まれる。
  return `${textId}${open}${isPlain && !/^-|-$/u.test(label) ? label : `"${escapeMindmapText(label)}"`}${close}`;
}

export function isPlainMindmapText(text: string): boolean {
  return plainPattern.test(text);
}

const escapedCharacters = /["#%&;<>\\`]/gu;

/** 引用符の中で記号として読まれる文字を、番号で書く。空の文は読めないので、空白の番号にする。 */
function escapeMindmapText(text: string): string {
  if (text.trim() === "") return "#160;";
  return text
    .replaceAll(escapedCharacters, (character) => `#${character.codePointAt(0)};`)
    .replaceAll("\n", "<br/>");
}

/**
 * 読み込んだ枝が、今の図のどの枝にあたるかを決める名前。親の文が変わっても同じ枝と分かるように、ふつうは枝の文だけにする。
 * 同じ文の枝がいくつもあるときは、親の文を前に付けて分ける。
 */
export function toMindmapNames(branches: readonly MindmapBranch[]): ReadonlyMap<string, string> {
  const labels = countTexts(branches.map((branch) => toOneLine(branch.label)));
  return toUniqueNames(branches, (label, parent) =>
    parent === undefined || labels.get(label) === 1 ? label : `${parent}/${label}`,
  );
}

/**
 * コメントが枝を指す名前。中心は文、ほかは「親の文/文」。
 * 後から同じ文の枝が増えても、付けたコメントが別の枝へ移らないように、いつも親の文を付ける。
 */
export function toMindmapCommentNames(
  branches: readonly MindmapBranch[],
): ReadonlyMap<string, string> {
  return toUniqueNames(branches, (label, parent) =>
    parent === undefined ? label : `${parent}/${label}`,
  );
}

/** 同じ名前になる枝には、2つめから番号を付ける。 */
function toUniqueNames(
  branches: readonly MindmapBranch[],
  toName: (label: string, parent: string | undefined) => string,
): ReadonlyMap<string, string> {
  const labels = new Map(branches.map(({ id, label }) => [id, toOneLine(label)] as const));
  const used = new Map<string, number>();
  return new Map(
    branches.map(({ id, label, parentId }) => {
      const name = toName(toOneLine(label), labels.get(parentId ?? ""));
      const count = (used.get(name) ?? 0) + 1;
      used.set(name, count);
      return [id, count === 1 ? name : `${name}:${count}`] as const;
    }),
  );
}

function countTexts(texts: readonly string[]): ReadonlyMap<string, number> {
  const counts = new Map<string, number>();
  for (const text of texts) counts.set(text, (counts.get(text) ?? 0) + 1);
  return counts;
}

function toOneLine(text: string): string {
  return text.replaceAll(/\s+/gu, " ").trim();
}
