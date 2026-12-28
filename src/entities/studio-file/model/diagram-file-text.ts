import {
  directivePattern,
  frontmatterPattern,
  toFrontmatterTitleLine,
} from "../../../shared/lib/mermaid";
import {
  toKeptDiagramLines,
  toLayoutId,
  writeLayoutComments,
  type LayoutCommentItem,
} from "../../../shared/lib/diagram-file-format";
import { toDiagramFileElements } from "./diagram-file-merge";
import { diagramFormats, type FormattedDiagram } from "./diagram-formats";
import { generateDiagramMermaid } from "./diagram-mermaid";
import {
  moveFlowchartFileText,
  toFlowchartContentKey,
  toFlowchartFileKey,
  writeFlowchartFileText,
  isWrittenDocument,
  type WrittenDocument,
} from "../../flowchart/@x/studio-file";
import type { StudioFile } from "./types";

/** 箱と線でできた図（ノート以外）。 */
type GraphDiagram = Exclude<StudioFile, WrittenDocument>;

/** 前に見たファイルのテキストと、それを読んだ図。図の ID は、今の図とそろえておく。 */
export type DiagramFileSource = { readonly diagram: StudioFile; readonly text: string };

const titleLinePattern = /^title\s*:.*$/mu;
const sequenceTitlePattern = /^\s*title(?:\s|:)/u;

/** 位置を除いた図の中身。同じなら、違いは箱の位置だけ。 */
export function toGraphContentKey(diagram: GraphDiagram): string {
  return diagram.type === "flowchart"
    ? toFlowchartContentKey(diagram)
    : `${diagram.title}\n${generateDiagramMermaid(diagram)}`;
}

/** 図の中身と箱の位置。ファイルに書く内容が変わったかどうかを比べるのに使う。 */
export function toGraphFileKey(diagram: GraphDiagram): string {
  if (diagram.type === "flowchart") return toFlowchartFileKey(diagram);
  const positions = toLayoutItems(diagram)
    .map(({ id, position }) => `${id} ${Math.round(position.x)} ${Math.round(position.y)}`)
    .toSorted((left, right) => left.localeCompare(right));

  return [toGraphContentKey(diagram), ...positions].join("\n");
}

/** 中身が同じテキストの位置の行だけを書き直す。ほかの行は、書き方も含めてそのまま残す。 */
export function moveGraphFileText(text: string, diagram: GraphDiagram): string {
  if (diagram.type === "flowchart") return moveFlowchartFileText(text, diagram);
  return diagram.type === "sequence" ? text : writeLayoutComments(text, toLayoutItems(diagram));
}

/** 図をファイルのテキストに書き出す。図が持たない行（コメント、設定、色やリンクの指定）は、前のテキストから引き継ぐ。 */
export function writeGraphFileText(diagram: GraphDiagram, source?: DiagramFileSource): string {
  // ファイルの図の種類が変わっていたら、前の種類の行は残さない。
  const previous = source?.diagram.type === diagram.type ? source : undefined;
  if (diagram.type === "flowchart") {
    return writeFlowchartFileText(
      diagram,
      previous?.text,
      previous?.diagram.type === "flowchart" ? previous.diagram.edges : [],
    );
  }

  return writeLayoutComments(toCode(diagram, previous), toLayoutItems(diagram));
}

function toCode(diagram: FormattedDiagram, previous: DiagramFileSource | undefined): string {
  const format = diagramFormats[diagram.type];
  const generated = generateDiagramMermaid(diagram);
  if (previous === undefined) return generated;
  const [typeLine, ...body] = generated.replace(frontmatterPattern, "").trimStart().split("\n");
  const kept = toKeptDiagramLines(
    previous.text,
    format.keptLines,
    toKeyResolver(diagram, previous),
  );
  const isRenamed = previous.diagram.title !== diagram.title;
  const frontmatter = frontmatterPattern.exec(previous.text)?.[0];
  const title = isRenamed ? writeTitle(frontmatter, diagram.title) : frontmatter;

  return [
    ...(title === undefined ? [] : [title]),
    ...previous.text.split(/\r?\n/u).filter((line) => directivePattern.test(line)),
    typeLine,
    ...kept.afterTypeLine,
    ...(format.restoreNumbering?.(body, previous.text) ?? body),
    // タイトルを変えたら、フロントマターに書いたほうを使う。
    ...kept.footer.filter((line) => !(isRenamed && sequenceTitlePattern.test(line))),
  ].join("\n");
}

function writeTitle(frontmatter: string | undefined, title: string): string {
  const titleLine = toFrontmatterTitleLine(title);
  if (frontmatter === undefined) return ["---", titleLine, "---"].join("\n");
  return titleLinePattern.test(frontmatter)
    ? frontmatter.replace(titleLinePattern, () => titleLine)
    : frontmatter.replace(/^---\s*?\n/u, () => `---\n${titleLine}\n`);
}

/** 前のテキストの名前を、同じ ID の箱の今の名前にする。画面で名前を変えても、色やリンクの行が付いてくる。 */
function toKeyResolver(
  diagram: FormattedDiagram,
  previous: DiagramFileSource,
): (rawName: string) => string | undefined {
  const names = new Map(
    toDiagramFileElements(diagram).boxes.map((box) => [box.id, box.group] as const),
  );
  const previousBoxes =
    previous.diagram.type === "flowchart" || isWrittenDocument(previous.diagram)
      ? []
      : toDiagramFileElements(previous.diagram).boxes;
  const nextNames = new Map(previousBoxes.map((box) => [box.group, names.get(box.id)] as const));

  const { toBoxGroup = (name) => name } = diagramFormats[diagram.type];
  return (rawName) => nextNames.get(toBoxGroup(rawName.trim().replaceAll('"', "")));
}

function toLayoutItems(diagram: FormattedDiagram): readonly LayoutCommentItem[] {
  return toDiagramFileElements(diagram).boxes.flatMap((box) =>
    box.position === undefined ? [] : [{ id: toLayoutId(box), position: box.position }],
  );
}
