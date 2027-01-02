import { t } from "../../../shared/lib/i18n";
import type { MindmapDB } from "mermaid/dist/diagrams/mindmap/mindmapDb.js";
import type { MindmapNode } from "mermaid/dist/diagrams/mindmap/mindmapTypes.js";
import { readMermaidTitle } from "./mermaid-import-parser";
import { decodeMermaidText } from "./mermaid-text";
import { isPlainMindmapText } from "./mindmap-mermaid";
import { toMindmapShape } from "./mindmap-shapes";
import type { MindmapBranch, MindmapDiagram } from "./types";
import { untitledImportTitles } from "./untitled-import";

export function importMindmapDatabase(db: object, code: string): MindmapDiagram {
  if (!isMindmapDb(db)) throw new Error(t("マインドマップのデータを読み取れませんでした。"));
  const now = new Date().toISOString();
  const root = db.getMindmap();
  return {
    createdAt: now,
    id: crypto.randomUUID(),
    mindmapModel: { branches: root === null ? [] : toBranches(root) },
    title: readMermaidTitle(code) ?? untitledImportTitles.mindmap,
    type: "mindmap",
    updatedAt: now,
  };
}

/** 枝と、その下の枝を、ファイルに書いた順に並べる。 */
function toBranches(node: MindmapNode, parentId?: string): readonly MindmapBranch[] {
  // 番号から作ると、消えた枝の ID を別の枝が受け継ぎ、書きかけの文がそちらに入る。
  const id = crypto.randomUUID();
  const textId = toText(node.nodeId);
  const label = toText(node.descr);
  return [
    {
      className: node.class,
      icon: node.icon,
      id,
      label,
      parentId,
      shape: toMindmapShape(node.type),
      textId: textId !== label && isPlainMindmapText(textId) ? textId : undefined,
    },
    ...node.children.flatMap((child) => toBranches(child, id)),
  ];
}

/** Mermaid は、文を HTML として安全な形に直している（`&` は `&amp;` になる）ので、もとの文字に戻す。 */
function toText(html: string): string {
  const text = html.replaceAll(/\s*<br\s*\/?>\s*/gu, "\n");
  const { textContent } = new DOMParser().parseFromString(`<body>${text}`, "text/html").body;
  return decodeMermaidText(textContent ?? text).trim();
}

function isMindmapDb(db: object): db is MindmapDB {
  return "getMindmap" in db && typeof db.getMindmap === "function";
}
