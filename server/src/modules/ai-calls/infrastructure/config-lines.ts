import { toConfigPath } from "../../../adapters/config-path.ts";
import { writePrivateText } from "../../../adapters/folder-config.ts";
import { readText } from "../../../adapters/read-text.ts";
import { createRunInOrder } from "../../../shared/run-in-order.ts";

// AI を動かすときの、使う人の設定。1つのファイルに、1行ずつ書く。

/** 続けて押されても、前の書き込みを消さないよう、1つずつ順に書く。 */
const runInOrder = createRunInOrder();

export const readLines = async (name: string): Promise<readonly string[]> => {
  const text = (await readText(toConfigPath(name))) ?? "";
  return text.split("\n").filter((line) => line !== "");
};

export const updateLines = async (
  name: string,
  update: (lines: readonly string[]) => readonly string[],
): Promise<void> => {
  await runInOrder(async () => {
    const lines = update(await readLines(name));
    await writePrivateText(toConfigPath(name), lines.map((line) => `${line}\n`).join(""));
  });
};
