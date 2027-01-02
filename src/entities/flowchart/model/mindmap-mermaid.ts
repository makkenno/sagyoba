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
  return `${textId}${open}${isPlain ? label : `"${escapeMindmapText(label)}"`}${close}`;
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
 * コメントが枝を指す名前。ふつうは枝の文。同じ文の枝がいくつもあるときは、親の文を前に付けて分ける。
 * 同じ親の下にもあるときは、2つめから番号を付ける。
 */
export function toMindmapNames(branches: readonly MindmapBranch[]): ReadonlyMap<string, string> {
  const labels = countTexts(branches.map((branch) => toOneLine(branch.label)));
  const names = branches.map((branch) => {
    const label = toOneLine(branch.label);
    const parent = toMindmapAncestors(branches, branch).at(0);
    return labels.get(label) === 1 || parent === undefined
      ? label
      : `${toOneLine(parent.label)}/${label}`;
  });
  const used = new Map<string, number>();
  return new Map(
    branches.map(({ id }, index) => {
      const count = (used.get(names[index]) ?? 0) + 1;
      used.set(names[index], count);
      return [id, count === 1 ? names[index] : `${names[index]}:${count}`] as const;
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
