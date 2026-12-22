import { t } from "../../../../shared/lib/i18n";
import type { StudioFile } from "../../../../entities/flowchart";
import {
  blankFlowchartTemplate,
  c4ComponentTemplate,
  c4ContainerTemplate,
  c4ContextTemplate,
  c4DeploymentTemplate,
  c4LandscapeTemplate,
  chatTemplate,
  classDiagramTemplate,
  erDiagramTemplate,
  generateDiagramMermaid,
  kanbanTemplate,
  markdownTemplate,
  sequenceDiagramTemplate,
  stateDiagramTemplate,
} from "../../../../entities/flowchart";

export type FlowchartCreationInput = {
  readonly templateId: string;
  readonly title: string;
};

type FlowchartCreationOption = {
  readonly defaultTitle: string;
  readonly id: string;
  /** 選ぶ前に見せる見本。図なら Mermaid、ノートなら Markdown。 */
  readonly sample: string;
  readonly template: StudioFile;
  readonly title: string;
};

/** 空のフローチャートから始めるので、見本だけを別に持つ。 */
const flowchartSample = t(
  "flowchart TB\n  start([開始]) --> check{在庫はある？}\n  check -->|はい| ship[発送する]\n  check -->|いいえ| order[取り寄せる]\n  order --> ship",
);

const markdownSample = t(
  "# 注文の流れ\n\n在庫があれば、その日に**発送**します。\n\n- [x] 在庫を確かめる\n- [ ] 取り寄せの日数を決める\n\n```mermaid\nflowchart LR\n  check{在庫} --> ship[発送する]\n```\n",
);

const kanbanSample = t(
  "# カンバン\n\n<!-- sagyoba-mode: kanban -->\n\n## 未着手\n\n- [ ] 取り寄せの日数を決める\n- [ ] 送料を見直す\n\n## 作業中\n\n- [ ] 在庫を確かめる\n\n## 完了\n\n- [x] 注文の流れを図にする\n",
);

/** 「新規作成」に並べる順。先頭のものが、はじめから選ばれている。C4 の図の名前は、公式（c4model.com）の図の名前に合わせる。 */
export const flowchartCreationOptions: readonly FlowchartCreationOption[] = [
  {
    defaultTitle: chatTemplate.title,
    id: "chat",
    sample: chatTemplate.text,
    template: chatTemplate,
    title: t("AI との会話"),
  },
  {
    defaultTitle: t("ノート"),
    id: "markdown",
    sample: markdownSample,
    template: markdownTemplate,
    title: t("ノート（Markdown）"),
  },
  {
    defaultTitle: kanbanTemplate.title,
    id: "kanban",
    sample: kanbanSample,
    template: kanbanTemplate,
    title: t("カンバン"),
  },
  {
    defaultTitle: t("フローチャート"),
    id: "blank-flowchart",
    sample: flowchartSample,
    template: blankFlowchartTemplate,
    title: t("フローチャート"),
  },
  toOption("sequence-diagram", t("シーケンス図"), sequenceDiagramTemplate, t("シーケンス図")),
  toOption("class-diagram", t("クラス図"), classDiagramTemplate, t("クラス図")),
  toOption("er-diagram", t("ER 図"), erDiagramTemplate, t("ER 図")),
  toOption("state-diagram", t("状態遷移図"), stateDiagramTemplate, t("状態遷移図")),
  toOption("c4-landscape", t("C4 システムランドスケープ"), c4LandscapeTemplate),
  toOption("c4-context", t("C4 システムコンテキスト"), c4ContextTemplate),
  toOption("c4-container", t("C4 コンテナ"), c4ContainerTemplate),
  toOption("c4-component", t("C4 コンポーネント"), c4ComponentTemplate),
  toOption("c4-deployment", t("C4 デプロイメント"), c4DeploymentTemplate),
];

function toOption(
  id: string,
  title: string,
  template: StudioFile,
  defaultTitle = template.title,
): FlowchartCreationOption {
  // 図の中の題名は、選択肢の名前と重なるので、見本には出さない。
  const sample = generateDiagramMermaid(template).replace(/^---\n[\s\S]*?\n---\n/u, "");
  return { defaultTitle, id, sample, template, title };
}

export function resolveFlowchartCreationOption(templateId: string): FlowchartCreationOption {
  return (
    flowchartCreationOptions.find((option) => option.id === templateId) ??
    flowchartCreationOptions[0]
  );
}
