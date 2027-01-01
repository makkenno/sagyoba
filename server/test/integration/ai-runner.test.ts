import { mkdir, mkdtemp, realpath, rm, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test";
import { AiSettingsSchema } from "#shared/ai-settings.ts";
import type { AiActivity } from "#shared/ai-activity.ts";
import type { AiKind, AiSettings } from "#shared/ai-settings.ts";
import { FolderPathSchema, parseJson } from "#shared/values.ts";
import { createAiRunner } from "../../src/modules/ai-calls/infrastructure/ai-runner.ts";
import type { AiRun } from "../../src/modules/ai-calls/domain/ai-run.ts";
import { AiPromptSchema, AiSessionSchema } from "../../src/modules/ai-calls/domain/ai-run.ts";

let root = "";

/** 受け取ったものを返事にして返す、にせの codex。「失敗」と頼まれたら失敗する。 */
const fakeCodex = `#!/usr/bin/env node
const prompt = require("node:fs").readFileSync(0, "utf8");
const print = (event) => console.log(JSON.stringify(event));
print({ type: "thread.started", thread_id: "t-1" });
console.log("読めない行");
if (prompt === "失敗") { print({ type: "turn.failed", error: { message: "上限です" } }); process.exit(1); }
if (prompt === "待つ") {
  print({ type: "item.completed", item: { type: "agent_message", text: String(process.pid) } });
  setInterval(() => {}, 1000);
  return;
}
if (prompt === "落ちる") { console.error("ログインしてください"); process.exit(1); }
print({ type: "item.completed", item: { type: "agent_message", text: "途中の言葉" } });
const { CLAUDECODE, NODE_ENV } = process.env;
const text = JSON.stringify({ args: process.argv.slice(2), cwd: process.cwd(), environment: { CLAUDECODE, NODE_ENV }, prompt });
print({ type: "item.completed", item: { type: "agent_message", text } });
`;

const activities: AiActivity[] = [];

/** npm と同じように、Windows では .cmd から Node.js を動かす。 */
const writeCommand = async (name: string, script: string) => {
  const file = path.join(root, "bin", name);
  if (process.platform === "win32") {
    await writeFile(`${file}.cjs`, script);
    await writeFile(`${file}.cmd`, `@echo off\r\nnode "%~dp0${name}.cjs" %*\r\n`);
    return;
  }
  await writeFile(file, script, { mode: 0o755 });
};

const isRunning = (pid: number): boolean => {
  try {
    return process.kill(pid, 0);
  } catch {
    return false;
  }
};

const runKind = async (kind: AiKind, prompt: string, session?: string, settings: AiSettings = {}) =>
  await createAiRunner().run(kind, {
    folder: FolderPathSchema.parse(root),
    onActivity: (activity) => {
      activities.push(activity);
    },
    prompt: AiPromptSchema.parse(prompt),
    session: AiSessionSchema.optional().parse(session),
    settings,
    signal: new AbortController().signal,
  });

const run = async (prompt: string, session?: string, settings?: AiSettings) =>
  await runKind("codex", prompt, session, settings);

/** 受け取ったものを返事にして返す、にせの agy。本物（1.6.1）と同じ形で出す。 */
const fakeAgy = `#!/usr/bin/env node
const { message } = JSON.parse(require("node:fs").readFileSync(0, "utf8"));
const print = (event) => console.log(JSON.stringify(event));
if (message.content === "失敗") {
  print({ event: "result", result: { conversation_id: "", status: "ERROR", response: "", error: "authentication failed" } });
  process.exit(1);
}
print({ event: "init", conversation_id: "g-1", init: {} });
const response = JSON.stringify({ args: process.argv.slice(2), prompt: message.content });
print({ event: "result", result: { conversation_id: "g-1", status: "SUCCESS", response } });
`;

/** 本物（2.x）と同じ形で出す、にせの claude。 */
const fakeClaude = `#!/usr/bin/env node
const prompt = require("node:fs").readFileSync(0, "utf8");
const print = (event) => console.log(JSON.stringify(event));
const say = (...content) => print({ type: "assistant", message: { content } });
print({ type: "system", subtype: "init", session_id: "c-1" });
say({ type: "thinking", thinking: "" });
say({ type: "text", text: "原因を調べます。" });
say({ type: "tool_use", name: "Bash", input: { command: "ls", description: "一覧を見る" } });
print({ type: "user", message: { content: [{ type: "tool_result", content: "a" }] } });
say({ type: "tool_use", name: "Read", input: { file_path: "/work/設計.md" } });
say({ type: "tool_use", name: "Agent", input: {} });
const isFailed = prompt === "失敗";
const result = isFailed ? "上限です" : JSON.stringify({ args: process.argv.slice(2), prompt });
print({ type: "result", is_error: isFailed, result, session_id: "c-1" });
`;

const readAnswer = (result: AiRun): unknown =>
  parseJson("text" in result ? result.text : undefined);

const setUp = async () => {
  root = await realpath(await mkdtemp(path.join(os.tmpdir(), "ai-runner-")));
  await mkdir(path.join(root, "bin"));
  await writeCommand("codex", fakeCodex);
  await writeCommand("agy", fakeAgy);
  await writeCommand("claude", fakeClaude);
  activities.length = 0;
  const folders = [path.join(root, "bin"), path.dirname(process.execPath)];
  vi.stubEnv("PATH", folders.join(path.delimiter));
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("CLAUDECODE", "1");
};

const tearDown = async () => {
  vi.unstubAllEnvs();
  await rm(root, { force: true, recursive: true });
};

describe("running Codex", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("passes the prompt, and returns the last answer without the server's own settings", async () => {
    expect(createAiRunner().kinds).toContain("codex");
    const result = await run("直して");
    expect(result).toMatchObject({ kind: "finished", session: "t-1" });
    expect(readAnswer(result)).toStrictEqual({
      args: [
        "exec",
        "--dangerously-bypass-approvals-and-sandbox",
        "--skip-git-repo-check",
        "--json",
        "-",
      ],
      cwd: root,
      environment: {},
      prompt: "直して",
    });
  });

  it("continues an earlier conversation", async () => {
    expect(readAnswer(await run("続き", "t-1"))).toMatchObject({
      args: [
        "exec",
        "resume",
        "--dangerously-bypass-approvals-and-sandbox",
        "--skip-git-repo-check",
        "--json",
        "t-1",
        "-",
      ],
    });
  });

  it("passes the chosen model and effort, also when it continues", async () => {
    const settings = AiSettingsSchema.parse({ effort: "high", model: "gpt-a" });
    expect(readAnswer(await run("続き", "t-1", settings))).toMatchObject({
      args: [
        "exec",
        "resume",
        "--dangerously-bypass-approvals-and-sandbox",
        "--skip-git-repo-check",
        "--json",
        "--model",
        "gpt-a",
        "--config",
        "model_reasoning_effort=high",
        "t-1",
        "-",
      ],
    });
  });

  it("returns the reason when Codex reports a failure, or ends without one", async () => {
    await expect(run("失敗")).resolves.toMatchObject({
      failure: "上限です",
      kind: "failed",
    });
    await expect(run("落ちる")).resolves.toMatchObject({
      failure: "ログインしてください",
      kind: "failed",
    });
  });

  it("returns the reason when Codex cannot be started", async () => {
    // node と同じフォルダに本物の codex が入っていることがあるので、そこも探させない。
    vi.stubEnv("PATH", path.join(root, "empty"));
    const result = await run("直して");
    expect("failure" in result ? result.failure : undefined).toContain("ENOENT");
  });
});

describe("stopping an AI", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("stops Codex itself, not only the command that started it", async () => {
    const controller = new AbortController();
    const pids: number[] = [];
    const result = await createAiRunner().run("codex", {
      folder: FolderPathSchema.parse(root),
      onActivity: ({ detail }) => {
        pids.push(Number(detail));
        controller.abort();
      },
      prompt: AiPromptSchema.parse("待つ"),
      session: undefined,
      settings: {},
      signal: controller.signal,
    });
    expect(result.kind).toBe("failed");
    expect(pids).toHaveLength(1);
    await vi.waitFor(() => {
      expect(pids.filter(isRunning)).toStrictEqual([]);
    });
  });
});

describe("running Gemini", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  const fixed = [
    "--no-server",
    "--input-format",
    "stream-json",
    "--output-format",
    "stream-json",
    "--dangerously-skip-permissions",
  ];

  it("runs agy with the prompt as one JSON line, and returns its answer", async () => {
    expect(createAiRunner().kinds).toContain("gemini");
    const result = await runKind("gemini", "1行目\n2行目");
    expect(result).toMatchObject({ kind: "finished", session: "g-1" });
    expect(readAnswer(result)).toStrictEqual({ args: fixed, prompt: "1行目\n2行目" });
  });

  it("continues with the chosen model and effort", async () => {
    const settings = AiSettingsSchema.parse({ effort: "high", model: "gemini-helium" });
    expect(readAnswer(await runKind("gemini", "続き", "g-1", settings))).toMatchObject({
      args: [...fixed, "--model", "gemini-helium", "--effort", "high", "--conversation", "g-1"],
    });
  });

  it("returns the reason when agy reports an error", async () => {
    await expect(runKind("gemini", "失敗")).resolves.toMatchObject({
      failure: "authentication failed",
      kind: "failed",
    });
  });
});

describe("running Claude", () => {
  beforeEach(setUp);
  afterEach(tearDown);

  it("tells what it is doing line by line, and returns the last result", async () => {
    const result = await runKind("claude", "直して", "c-1");
    expect(result).toMatchObject({ kind: "finished", session: "c-1" });
    expect(readAnswer(result)).toStrictEqual({
      args: [
        "-p",
        "--dangerously-skip-permissions",
        "--output-format",
        "stream-json",
        "--verbose",
        "--resume",
        "c-1",
      ],
      prompt: "直して",
    });
    expect(activities).toStrictEqual([
      { action: "say", detail: "原因を調べます。" },
      { action: "run", detail: "一覧を見る" },
      { action: "read", detail: "設計.md" },
      { action: "other", detail: "Agent" },
    ]);
  });

  it("returns the reason when Claude reports a failure", async () => {
    await expect(runKind("claude", "失敗")).resolves.toMatchObject({
      failure: "上限です",
      kind: "failed",
    });
  });
});
