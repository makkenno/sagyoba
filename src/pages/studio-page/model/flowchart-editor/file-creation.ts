import {
  importDiagramMermaid,
  isUntitledImport,
  toMermaidCode,
  type StudioFile,
  type StudioFileRepository,
} from "../../../../entities/flowchart";
import type { Subfolder } from "#shared/folders.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { toFileExtension } from "../file-sync/file-identity";
import type { NewFilePlace } from "../file-sync/file-sync-entry";
import type { FileSyncSession } from "../file-sync/file-sync-session";
import {
  resolveFlowchartCreationOption,
  type FlowchartCreationInput,
} from "./flowchart-creation-options";

type FileCreationInput = {
  /** 元に戻せる図のファイルの名前。新しい図には使わない。 */
  readonly deletedFileNames: readonly SyncedFileName[];
  readonly onCreated: (diagram: StudioFile) => void;
  readonly repository: StudioFileRepository;
  readonly session: FileSyncSession;
};

/** 図を、ひな型か Mermaid のテキストから作る。 */
export function createFileCreation({
  deletedFileNames,
  onCreated,
  repository,
  session,
}: FileCreationInput) {
  /** 図を作る。同期しているなら、はじめからファイルの図にする。 */
  const createDiagram = async (template: StudioFile, title: string, place: NewFilePlace = {}) => {
    const file = session.files.create(title, deletedFileNames, toFileExtension(template));
    const diagram = await repository.createFromTemplate({ id: file?.id, template, title });
    if (file !== undefined) session.startFile(diagram, file.name, place);
    onCreated(diagram);
  };
  const createFlowchartDiagram = (input: FlowchartCreationInput, folder?: Subfolder) => {
    const { defaultTitle, template } = resolveFlowchartCreationOption(input.templateId);
    return createDiagram(template, input.title.trim() === "" ? defaultTitle : input.title, {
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

  return { createFlowchartDiagram, importMermaidDiagram };
}
