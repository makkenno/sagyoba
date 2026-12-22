import { appendFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { readText } from "../../../adapters/read-text.ts";
import { DocumentTextSchema } from "../../../shared/values.ts";
import type { AgentDocumentName, AgentDocuments } from "../application/ports.ts";

export const createAgentDocuments = (project: string): AgentDocuments => {
  const read = async (name: AgentDocumentName) =>
    DocumentTextSchema.safeParse(await readText(path.join(project, name))).data;
  return {
    append: async (name, text) => {
      const before = (await read(name)) ?? "";
      const separator = before === "" || before.endsWith("\n") ? "" : "\n";
      await appendFile(path.join(project, name), `${separator}${text}`);
    },
    // リンクなど、読まなかったものがすでにあれば、上書きせずに止める。
    create: async (name, text) => {
      await writeFile(path.join(project, name), text, { flag: "wx" });
    },
    read,
  };
};
