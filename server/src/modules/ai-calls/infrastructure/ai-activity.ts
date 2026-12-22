import path from "node:path";
import { z } from "zod";
import type { AiActivity } from "#shared/ai-activity.ts";
import { AiActivityDetailSchema, orMissing } from "#shared/values.ts";

/** AI ごとに違う道具の名前と、中身が入っている欄。 */
interface ToolUse {
  readonly input?: Readonly<Record<string, unknown>> | undefined;
  readonly name: string;
}

type Action = AiActivity["action"];

/** 表にない道具は other とし、名前を出す。 */
const actions: Readonly<Partial<Record<string, Action>>> = {
  // Claude Code
  Bash: "run",
  Edit: "edit",
  Glob: "search",
  Grep: "search",
  NotebookEdit: "edit",
  Read: "read",
  WebFetch: "web",
  WebSearch: "web",
  Write: "edit",
  // Antigravity CLI
  find_by_name: "search",
  grep_search: "search",
  list_dir: "read",
  multi_replace_file_content: "edit",
  read_file: "read",
  read_url_content: "web",
  replace_file_content: "edit",
  run_command: "run",
  search_web: "web",
  view_file: "read",
  write_file: "edit",
  write_to_file: "edit",
};

/** 中身として出す欄。前にあるものを先に使う。 */
const detailKeys: Readonly<Record<Exclude<Action, "say">, readonly string[]>> = {
  edit: ["file_path", "notebook_path", "Path", "TargetFile"],
  other: [],
  read: ["file_path", "Path", "AbsolutePath", "DirectoryPath"],
  run: ["description", "command", "CommandLine"],
  search: ["pattern", "Query", "Pattern"],
  web: ["query", "url", "Url"],
};

const toActivity = (action: Action, text: unknown): AiActivity => {
  const isFile = action === "read" || action === "edit";
  const shown = isFile && typeof text === "string" ? path.basename(text) : text;
  return { action, detail: AiActivityDetailSchema.safeParse(shown).data };
};

/** AI が話した言葉。空なら、何もしていないのと同じにする。 */
const toSpeech = (text: unknown): AiActivity | undefined => {
  const activity = toActivity("say", text);
  return activity.detail === undefined ? undefined : activity;
};

const toToolActivity = ({ input = {}, name }: ToolUse): AiActivity => {
  const action = Object.hasOwn(actions, name) ? (actions[name] ?? "other") : "other";
  if (action === "other" || action === "say") {
    return toActivity("other", name);
  }
  const key = detailKeys[action].find((candidate) => typeof input[candidate] === "string");
  return toActivity(action, key === undefined ? undefined : input[key]);
};

const InputSchema = orMissing(z.record(z.string(), z.unknown()));

const ClaudeActivitySchema = z.object({
  message: z.object({
    content: z.array(
      z.union([
        z.object({ input: InputSchema, name: z.string(), type: z.literal("tool_use") }),
        z.object({ text: z.string(), type: z.literal("text") }),
        z.object({ type: z.string() }),
      ]),
    ),
  }),
  type: z.literal("assistant"),
});

export const readClaudeActivity = (event: unknown): AiActivity | undefined => {
  const part = ClaudeActivitySchema.safeParse(event).data?.message.content.findLast(
    (content) => "name" in content || "text" in content,
  );
  if (part !== undefined && "name" in part) {
    return toToolActivity(part);
  }
  return part !== undefined && "text" in part ? toSpeech(part.text) : undefined;
};

const CodexActivitySchema = z.object({
  item: z.discriminatedUnion("type", [
    z.object({ text: z.string(), type: z.literal("agent_message") }),
    z.object({ command: z.string(), type: z.literal("command_execution") }),
    z.object({
      changes: z.array(z.object({ path: z.string() })),
      type: z.literal("file_change"),
    }),
    z.object({ tool: orMissing(z.string()), type: z.literal("mcp_tool_call") }),
    // 探す言葉は、終わったときに初めて入る。
    z.object({ query: orMissing(z.string()), type: z.literal("web_search") }),
  ]),
  type: z.enum(["item.started", "item.completed"]),
});

/** Codex はコマンドをシェルで包んで出すので、中のコマンドだけにする。 */
const unwrapShell = (command: string): string =>
  /^\S*sh -lc (?<quote>["'])(?<inner>[\s\S]*)\k<quote>$/u.exec(command)?.groups?.inner ?? command;

const toCodexActivity = (
  item: z.infer<typeof CodexActivitySchema>["item"],
): AiActivity | undefined => {
  switch (item.type) {
    case "agent_message": {
      return toSpeech(item.text);
    }
    case "command_execution": {
      return toActivity("run", unwrapShell(item.command));
    }
    case "file_change": {
      return toActivity("edit", item.changes.at(-1)?.path);
    }
    case "mcp_tool_call": {
      return toActivity("other", item.tool);
    }
    case "web_search": {
      return toActivity("web", item.query);
    }
    default: {
      return item satisfies never;
    }
  }
};

export const readCodexActivity = (event: unknown): AiActivity | undefined => {
  const { data } = CodexActivitySchema.safeParse(event);
  return data === undefined ? undefined : toCodexActivity(data.item);
};

/** 言葉は細切れに届くので、道具だけを読む。 */
const GeminiActivitySchema = z.object({
  event: z.literal("step_update"),
  step_update: z.object({
    state: z.literal("ACTIVE"),
    step_type: z.literal("tool"),
    tool_info: z.object({ name: z.string(), parameters: InputSchema }),
  }),
});

export const readGeminiActivity = (event: unknown): AiActivity | undefined => {
  const tool = GeminiActivitySchema.safeParse(event).data?.step_update.tool_info;
  return tool === undefined
    ? undefined
    : toToolActivity({ input: tool.parameters, name: tool.name });
};
