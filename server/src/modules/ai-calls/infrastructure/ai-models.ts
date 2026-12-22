import os from "node:os";
import path from "node:path";
import { z } from "zod";
import type { AiCalls } from "#shared/sync-protocol.ts";
import type { AiModelChoice } from "#shared/ai-settings.ts";
import { AiEffortSchema, AiModelSchema, orMissing, parseJson } from "#shared/values.ts";
import { readText } from "../../../adapters/read-text.ts";

const toChoice = (name: string, efforts: readonly string[]): AiModelChoice => ({
  efforts: efforts.map((effort) => AiEffortSchema.parse(effort)),
  name: AiModelSchema.parse(name),
});

const upToXhigh = ["low", "medium", "high", "xhigh"];
const upToMax = [...upToXhigh, "max"];
const upToUltra = [...upToMax, "ultra"];

/** 短い名前は、いつも新しい版を指す。版を決めて呼びたいときのために、今の版の正式な名前も出す。 */
const claudeModels = [
  "fable",
  "opus",
  "sonnet",
  "haiku",
  "claude-opus-5-6",
  "claude-sonnet-5-6",
].map((name) => toChoice(name, upToMax));

/**
 * Codex 0.179.0 の `codex debug models --bundled` に出るモデル。
 * Codex が古いと、この PC の一覧には一部しか出ないので、足りないものを補う。
 */
const knownCodexModels = [
  toChoice("gpt-6.3-astra", [...upToUltra, "persistent"]),
  toChoice("gpt-6.2-sol", upToUltra),
  toChoice("gpt-6.2-astra", upToUltra),
  toChoice("gpt-6.1-terra", upToUltra),
  toChoice("gpt-6.1-sol", upToUltra),
  toChoice("gpt-6-astra", upToUltra),
  toChoice("gpt-6-sol", upToUltra),
  toChoice("gpt-6-luna", upToMax),
  toChoice("gpt-5.6-sol", upToUltra),
  toChoice("gpt-5.6-terra", upToUltra),
  toChoice("gpt-5.6-luna", upToMax),
  toChoice("gpt-5.5", upToXhigh),
];

/**
 * Antigravity の個人向けのプランで選べる Gemini のモデル（agy 1.6.1）。
 * `agy models` は深さごとに別の名前（gemini-helium-high など）を出すが、深さを除いた名前と --effort でも選べる。
 */
const geminiModels = [
  toChoice("gemini-4-neon", upToXhigh),
  toChoice("gemini-4-carbon", ["low", "medium", "high"]),
  toChoice("gemini-helium", upToXhigh),
  toChoice("gemini-4-hydrogen", upToXhigh),
];

/** Codex が、このアカウントで使えるモデルを覚えておくファイル。 */
const CodexModelsSchema = z.object({
  models: z.array(
    orMissing(
      z.object({
        slug: AiModelSchema,
        supported_reasoning_levels: orMissing(
          z.array(orMissing(z.object({ effort: AiEffortSchema }))),
        ),
        visibility: z.literal("list"),
      }),
    ),
  ),
});

/** この PC の Codex が覚えているモデル。読めなければ undefined。 */
const readCodexModels = async (): Promise<readonly AiModelChoice[] | undefined> => {
  const home = process.env.CODEX_HOME ?? path.join(os.homedir(), ".codex");
  try {
    const text = await readText(path.join(home, "models_cache.json"));
    const { data } = CodexModelsSchema.safeParse(parseJson(text));
    const models = data?.models.filter((model) => model !== undefined);
    return models?.map((model) => {
      const known = knownCodexModels.find(({ name }) => name === model.slug);
      const efforts = model.supported_reasoning_levels?.flatMap((level) => level?.effort ?? []);
      return { efforts: efforts ?? known?.efforts ?? [], name: model.slug };
    });
  } catch {
    return undefined;
  }
};

/** この PC の一覧にあるものを先に、そのままの深さで出す。 */
export const readModels = async (): Promise<AiCalls["models"]> => {
  const listed = (await readCodexModels()) ?? [];
  const listedNames = new Set(listed.map(({ name }) => name));
  return {
    claude: claudeModels,
    codex: [...listed, ...knownCodexModels.filter(({ name }) => !listedNames.has(name))],
    gemini: geminiModels,
  };
};
