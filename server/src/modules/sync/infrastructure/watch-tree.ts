import { lstatSync } from "node:fs";
import path from "node:path";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { WatchFolder } from "../application/ports.ts";
import { createWatchFolder } from "./watch-folder.ts";

/**
 * フォルダと、その中のフォルダを見張る。
 * まとめて見張る機能（recursive）は、node_modules などの中まで見張るので使わず、図を読むフォルダだけを1つずつ見張る。
 */
export const createWatchTree =
  (directory: string, readFolders: () => Promise<readonly string[]>): WatchFolder =>
  (onChange, onError) => {
    const stops = new Map<string, () => void>();
    let isStopped = false;

    const update = async (handleChange: (name: unknown) => Promise<void>) => {
      const folders = await readFolders();
      if (isStopped) {
        return;
      }
      // 消して作り直したフォルダは、同じ名前でも見張り直す。
      const targets = new Map<string, string>(
        folders.flatMap((folder) => {
          const target = path.join(directory, folder);
          const status = lstatSync(target, { throwIfNoEntry: false });
          return status === undefined ? [] : [[`${String(status.ino)}:${folder}`, target] as const];
        }),
      );
      for (const [key, stop] of stops) {
        if (!targets.has(key)) {
          stop();
          stops.delete(key);
        }
      }
      for (const [key, target] of targets) {
        if (!stops.has(key)) {
          stops.set(key, createWatchFolder(target)(handleChange, onError));
        }
      }
    };
    const handleChange = async (name: unknown) => {
      // 新しいフォルダを見張り始めてから中を読むので、そのあいだにできたファイルも見落とさない。
      await update(handleChange);
      if (!isStopped) {
        await onChange(name);
      }
    };

    const stopRoot = createWatchFolder(directory)(handleChange, onError);
    runInBackground(async () => {
      await update(handleChange);
    }, onError);
    return () => {
      isStopped = true;
      stopRoot();
      for (const stop of stops.values()) {
        stop();
      }
    };
  };
