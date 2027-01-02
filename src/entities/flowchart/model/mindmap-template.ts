import { t } from "../../../shared/lib/i18n";
import type { MindmapDiagram } from "./types";

/** 新しいマインドマップ。中心の言葉だけを置き、そこから枝を広げてもらう。 */
export const mindmapTemplate: MindmapDiagram = {
  createdAt: "2027-01-03T00:00:00.000Z",
  id: "mindmap-template",
  mindmapModel: { branches: [{ id: "branch_1", label: t("中心の言葉"), parentId: undefined }] },
  title: t("マインドマップ"),
  type: "mindmap",
  updatedAt: "2027-01-03T00:00:00.000Z",
};
