import { toKeptLines } from "./flowchart-file-kept-lines";
import { isC4Mode } from "./flowchart-node-kinds";
import {
  generateFlowchartBody,
  generateFlowchartMermaid,
  toMermaidId,
  toNodeColorLines,
} from "./flowchart-mermaid";
import { writeLayoutComments } from "./layout-comments";
import type { FlowchartDiagram, FlowchartEdge } from "./types";

export const directivePattern = /^\s*%%\{.*\}%%\s*$/u;
export const frontmatterPattern = /^---\s*\r?\n[\s\S]*?\r?\n---(?=\r?\n|$)/u;

/** 位置を除いた図の中身。同じなら、違いは箱の位置だけ。 */
export function toFlowchartContentKey(diagram: FlowchartDiagram): string {
  return generateFlowchartMermaid(diagram);
}

/** 図の中身と箱の位置。ファイルに書く内容が変わったかどうかを比べるのに使う。 */
export function toFlowchartFileKey(diagram: FlowchartDiagram): string {
  const positions = diagram.nodes
    .map(
      (node) =>
        `${toMermaidId(node.id)} ${Math.round(node.position.x)} ${Math.round(node.position.y)}`,
    )
    .toSorted((left, right) => left.localeCompare(right));

  return [toFlowchartContentKey(diagram), ...positions].join("\n");
}

/** 中身が同じテキストの位置の行だけを書き直す。ほかの行は、書き方も含めてそのまま残す。 */
export function moveFlowchartFileText(text: string, diagram: FlowchartDiagram): string {
  const rawIds = findRawIds(text, diagram);

  return writeLayoutComments(
    text,
    diagram.nodes
      .toSorted((left, right) => left.order - right.order)
      .map((node) => ({ id: rawIds.get(node.id) ?? node.id, position: node.position })),
  );
}

/**
 * 図をファイルのテキストに書き出す。図が持たない行（コメント、設定、色やリンクの指定）は、前のテキストから引き継ぐ。
 * previousEdges は、前のテキストの線。線の ID は diagram とそろえておく。
 */
export function writeFlowchartFileText(
  diagram: FlowchartDiagram,
  previousText = "",
  previousEdges: readonly FlowchartEdge[] = [],
): string {
  const header = isC4Mode(diagram.mode)
    ? []
    : [
        ...(frontmatterPattern.exec(previousText)?.slice(0, 1) ?? []),
        ...previousText.split(/\r?\n/u).filter((line) => directivePattern.test(line)),
      ];
  const footer = toKeptLines({ diagram, previousEdges, previousText });
  const code = [
    ...header,
    generateFlowchartBody(diagram),
    ...footer,
    ...toNodeColorLines(diagram),
  ].join("\n");

  return writeLayoutComments(
    code,
    diagram.nodes
      .toSorted((left, right) => left.order - right.order)
      .map((node) => ({ id: toMermaidId(node.id), position: node.position })),
  );
}

/** 書き出しで ID の「-」が「_」に変わった図でも、元のテキストの ID で位置を書く。 */
function findRawIds(text: string, diagram: FlowchartDiagram): ReadonlyMap<string, string> {
  return new Map(
    diagram.nodes.flatMap((node) => {
      const id = toMermaidId(node.id);
      return node.id !== id && !text.includes(node.id) && text.includes(id)
        ? [[node.id, id] as const]
        : [];
    }),
  );
}
