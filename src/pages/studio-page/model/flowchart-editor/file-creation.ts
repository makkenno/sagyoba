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
export function createFileCreation(input: FileDuplicationInput) {
  const {
    controller: { session },
    deletedFileNames,
    onCreated,
    repository,
  } = input;
  /** 図を作る。同期しているなら、はじめからファイルの図にする。 */
  const createDiagram = async (template: StudioFile, title: string, place: NewFilePlace = {}) => {
    const file = session.files.create(title, deletedFileNames, toFileExtension(template));
    const diagram = await repository.createFromTemplate({ id: file?.id, template, title });
    if (file !== undefined) session.startFile(diagram, file.name, place);
    onCreated(diagram);
  };
  const createFlowchartDiagram = (choice: FlowchartCreationInput, folder?: Subfolder) => {
    const { defaultTitle, template } = resolveFlowchartCreationOption(choice.templateId);
    return createDiagram(template, choice.title.trim() === "" ? defaultTitle : choice.title, {
      folder,
    });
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
    createFlowchartDiagram,
    duplicateFile: createFileDuplication(input),
    importMermaidDiagram,
  };
}
