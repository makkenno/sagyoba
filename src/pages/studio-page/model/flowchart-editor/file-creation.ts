import {
  importDiagramMermaid,
  isUntitledImport,
  toMermaidCode,
  type StudioFile,
} from "../../../../entities/flowchart";
import type { Subfolder } from "#shared/folders.ts";
import { toFileExtension } from "../file-sync/file-identity";
import type { NewFilePlace } from "../file-sync/file-sync-entry";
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
  };
  const createFlowchartDiagram = (choice: FlowchartCreationInput, folder?: Subfolder) => {
    const { defaultTitle, template } = resolveFlowchartCreationOption(choice.templateId);
    return createDiagram(template, choice.title.trim() === "" ? defaultTitle : choice.title, {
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
