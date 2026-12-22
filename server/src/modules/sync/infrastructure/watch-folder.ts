import { watch } from "node:fs";
import path from "node:path";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { WatchFolder } from "../application/ports.ts";

const settleMilliseconds = 60;

export const createWatchFolder =
  (directory: string): WatchFolder =>
  (onChange, onError) => {
    const timers = new Map<string, NodeJS.Timeout>();
    const watcher = watch(directory, (_event, changedName) => {
      if (changedName === null) {
        return;
      }
      const name = path.basename(changedName);
      // 書きかけの中身や、消して作り直す保存のしかたを拾わないよう、変化が落ち着いてから読む。
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => {
          timers.delete(name);
          runInBackground(async () => {
            await onChange(name);
          }, onError);
        }, settleMilliseconds),
      );
    });
    watcher.on("error", onError);

    return () => {
      watcher.close();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    };
  };
