import { reuseElement, toMatchedId, type DiagramFileFormat } from "./diagram-file-format";
import { toMindmapLines, toMindmapNames } from "./mindmap-mermaid";
import type { MindmapDiagram } from "./types";

/** 枝の位置はいつも中身から決めるので、位置の行は書かない。 */
export const mindmapFileFormat: DiagramFileFormat<MindmapDiagram> = {
  rebuild: ({ boxes, current, imported }) => ({
    ...imported,
    mindmapModel: {
      // 枝の並びも、どの枝の下にあるかも、ファイルのとおりにする。
      branches: imported.mindmapModel.branches.map((branch) =>
        reuseElement(branch, current?.mindmapModel.branches, boxes, {
          parentId: branch.parentId === undefined ? undefined : toMatchedId(branch.parentId, boxes),
        }),
      ),
    },
  }),
  toBoxes: ({ mindmapModel: { branches } }) => {
    const names = toMindmapNames(branches);
    return branches.map((branch) => ({
      group: names.get(branch.id) ?? branch.label,
      id: branch.id,
      label: branch.label,
      text: toMindmapLines(branch).join("\n"),
    }));
  },
  toLinks: () => [],
  withPositions: (diagram) => diagram,
};
