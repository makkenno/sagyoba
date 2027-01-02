import {
  importDiagramMermaid,
  isUntitledImport,
  toMermaidCode,
  type StudioFile,
} from "../../../../entities/flowchart";
import type { Subfolder } from "#shared/folders.ts";
import { t } from "../../../../shared/lib/i18n";
import { createThreadId, toThreadLine } from "../comments/comment-lines";
import { toFileExtension } from "../file-sync/file-identity";
import type { NewFilePlace } from "../file-sync/file-sync-entry";
import { sendCommentLines } from "../file-sync/file-sync-transport";
import { createFileDuplication, type FileDuplicationInput } from "./file-duplication";
import {
  resolveFlowchartCreationOption,
  type FlowchartCreationInput,
} from "./flowchart-creation-options";

/** 図を、ひな型か Mermaid のテキストか、今あるファイルから作る。 */
export function createFileCreation(
  input: FileDuplicationInput & {
    readonly inSide: {
      /** 左で開いているもの。右に作るものは、これと同じフォルダに入れる。 */
      readonly besideId: string | undefined;
      /** 作ったものを、右に開く。 */
      readonly open: (diagram: StudioFile) => void;
    };
  },
) {
  const {
    controller: { session },
    deletedFileNames,
    inSide: { besideId, open },
    onCreated,
    repository,
  } = input;
  /** 図を作る。同期しているなら、はじめからファイルの図にする。 */
  const createDiagram = async (
    template: StudioFile,
    title: string,
    place: NewFilePlace = {},
    show = onCreated,
  ) => {
    const file = session.files.create(title, deletedFileNames, toFileExtension(template));
    const diagram = await repository.createFromTemplate({ id: file?.id, template, title });
    if (file !== undefined) session.startFile(diagram, file.name, place);
    show(diagram);
    return file?.name;
  };
  const createFlowchartDiagram = async (choice: FlowchartCreationInput, folder?: Subfolder) => {
    const { defaultTitle, template } = resolveFlowchartCreationOption(choice.templateId);
    const ask = toAiRequest(choice);
    if (ask !== undefined) {
      // 頼んだことと返事が残るよう、新しい会話で頼む。
      const fileName = await createDiagram(template, ask.title ?? defaultTitle, { folder });
      if (fileName === undefined) return;
      sendCommentLines(fileName, toThreadLine(createThreadId(), undefined, ask.text));
      return;
    }
    await createDiagram(template, choice.title.trim() === "" ? defaultTitle : choice.title, {
      folder,
    });
  };
  /** 名前は聞かずに、右に作って開く。名前は後から変えられる。 */
  const createFileInSide = (templateId: string) => {
    const { defaultTitle, template } = resolveFlowchartCreationOption(templateId);
    const folder = besideId === undefined ? undefined : session.files.get(besideId)?.folder;
    return createDiagram(template, defaultTitle, { folder }, open);
  };
  const importMermaidDiagram = async (text: string, title: string) => {
    const template = await importDiagramMermaid(text);
    const newTitle = title.trim() || template.title;
    // タイトルが書かれていないテキストなら、付けた名前はファイルの名前にだけ使い、テキストは変えない。
    const diagram = isUntitledImport(template) ? { ...template, title: newTitle } : template;
    await createDiagram(template, newTitle, {
      source: { diagram, text: toMermaidCode(text) },
    });
  };

  return {
    createFileInSide,
    createFlowchartDiagram,
    duplicateFile: createFileDuplication(input),
    importMermaidDiagram,
  };
}

type AiRequest = {
  readonly text: string;
  /** 会話の名前。なければ、はじめの名前のままにして、AI に付けてもらう。 */
  readonly title?: string;
};

const noRequest: AiRequest | undefined = undefined;

/** AI が作るもの（PR の差分と説明ページ）なら、会話で頼む文。 */
function toAiRequest({ explanation, pullRequest }: FlowchartCreationInput): AiRequest | undefined {
  if (pullRequest !== undefined) {
    const { number, repository, url } = pullRequest;
    return {
      text: t("この PR の差分のファイルを作って、ここで見られるようにしてください。\n{0}", url),
      title: t("{0} PR {1} の差分", repository, number),
    };
  }
  if (explanation === undefined) return noRequest;
  return {
    text: t(
      "次のことを説明する HTML のページを作って、ここで見られるようにしてください。\n\n{0}",
      explanation.trim(),
    ),
  };
}
