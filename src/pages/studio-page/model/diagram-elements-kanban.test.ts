import { expect, it } from "vite-plus/test";
import { kanbanTemplate } from "../../../entities/flowchart";
import { toDiagramElements } from "./diagram-elements";

it.each([
  ["kanban", true],
  ["scrap", false],
  ["chat", false],
])("knows whether the boxes are kanban cards: %s", (mode, isKanban) => {
  const text = `# 開発\n\n<!-- sagyoba-mode: ${mode} -->\n\n## 2026-01-10 19:20\n\n- [ ] 検索\n`;
  expect(toDiagramElements({ ...kanbanTemplate, text, title: "開発" }).isKanban).toBe(isKanban);
});
