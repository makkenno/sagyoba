import {
  readFlowchartModeComment,
  importDiffDocument,
  importHtmlDocument,
  importMarkdownDocument,
  importTableDocument,
  blankFlowchartTemplate,
  type FlowchartDirection,
} from "../../flowchart/@x/studio-file";
import { diagramFormats } from "./diagram-formats";
import { importDiagramMermaid } from "./diagram-import";
import { frontmatterPattern, readMermaidTitle, toMermaidCode } from "../../../shared/lib/mermaid";
import type { StudioFile } from "./types";
import { untitledImportTitles } from "./untitled-import";

const blankHeaderPattern =
  /^(?:(?<flowchart>flowchart|graph)(?:\s+(?<direction>TB|TD|LR|RL|BT))?|(?<sequence>sequenceDiagram)|(?<class>classDiagram)(?:-v2)?|(?<er>erDiagram)|(?<state>stateDiagram)(?:-v2)?)\s*;?$/u;

/**
 * 同期するファイルを図にする。まだ何も置いていない図（図の種類の行だけ）も、空の図として読む。
 * 画面で作ったばかりの図や、中身をすべて消した図が、読めないファイルにならないようにする。
 */
export function importDiagramFile(text: string, name: string): Promise<StudioFile> {
  if (name.endsWith(".md")) return Promise.resolve(importMarkdownDocument(text));
  if (name.endsWith(".html")) return Promise.resolve(importHtmlDocument(text));
  if (name.endsWith(".diff")) return Promise.resolve(importDiffDocument(text));
  if (name.endsWith(".tsv")) return Promise.resolve(importTableDocument(text));
  const blank = toBlankDiagram(toMermaidCode(text));
  return blank === undefined ? importDiagramMermaid(text) : Promise.resolve(blank);
}

const formattedTypes = ["sequence", "class", "er", "state"] as const;

const noBlankDiagram: StudioFile | undefined = undefined;

function toBlankDiagram(code: string): StudioFile | undefined {
  const groups = readBlankHeader(code);
  if (groups === undefined) return noBlankDiagram;
  const now = new Date().toISOString();
  const identity = { createdAt: now, id: crypto.randomUUID(), updatedAt: now };
  const title = readMermaidTitle(code);

  if (groups.flowchart !== undefined) {
    return {
      ...blankFlowchartTemplate,
      ...identity,
      direction: toDirection(groups.direction),
      mode: readFlowchartModeComment(code) ?? "standard",
      title: title ?? untitledImportTitles.flowchart,
    };
  }
  const type = formattedTypes.find((candidate) => groups[candidate] !== undefined);
  if (type === undefined) return noBlankDiagram;
  const format = diagramFormats[type];
  return format.createEmpty({ ...identity, title: title ?? format.untitledTitle });
}

/** 図の種類の行だけなら、その行の読み取り結果。 */
function readBlankHeader(code: string) {
  const statements = code
    .replace(frontmatterPattern, "")
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line !== "" && !line.startsWith("%%"));
  return statements.length === 1 ? blankHeaderPattern.exec(statements[0])?.groups : undefined;
}

function toDirection(direction: string | undefined): FlowchartDirection {
  return direction === "LR" || direction === "RL" || direction === "BT" ? direction : "TB";
}
