import { lstatSync, readdirSync, watch } from "node:fs";
import path from "node:path";
import { hasErrorCode } from "../../../adapters/folder-config.ts";
import { runInBackground } from "../../../shared/run-in-background.ts";
import type { WatchFolder } from "../application/ports.ts";

const settleMilliseconds = 60;

/** 監視が効き始めるまでの時間（混んでいるときの実測で約20ミリ秒）より、十分に長く待つ。 */
const recheckMilliseconds = 200;

/** 中身や置き場所が変わると変わる印。なければ undefined。 */
const readMark = (file: string): string | undefined => {
  const status = lstatSync(file, { throwIfNoEntry: false });
  return status && [status.ino, status.size, status.mtimeMs, status.ctimeMs].join(":");
};

/** フォルダがなくなっていたら、中身は空とみなす。 */
const readMarks = (directory: string): Map<string, string | undefined> => {
  try {
    return new Map(
      readdirSync(directory).map((name) => [name, readMark(path.join(directory, name))]),
    );
  } catch (error) {
    if (hasErrorCode(error, "ENOENT")) {
      return new Map();
    }
    throw error;
  }
};

/**
 * macOS では、どれか1つのフォルダの監視を始めるか止めると、見張っているすべてのフォルダで、
 * その前後の変化が届かないことがある（libuv が全体の監視を作り直すため）。
 * そこで、始めるか止めるたびに、すべてのフォルダを前に見た状態と比べ直す。
 */
const rechecks = new Set<() => void>();
const pending: { timer?: NodeJS.Timeout } = {};

const recheckAllLater = () => {
  clearTimeout(pending.timer);
  if (rechecks.size === 0) {
    return;
  }
  pending.timer = setTimeout(() => {
    for (const recheck of rechecks) {
      recheck();
    }
  }, recheckMilliseconds);
};

export const createWatchFolder =
  (directory: string): WatchFolder =>
  (onChange, onError) => {
    // 監視を始める前に読むので、効き始めるまでの変化も、あとの比べ直しで見つかる。
    const marks = readMarks(directory);
    const timers = new Map<string, NodeJS.Timeout>();
    const reportLater = (name: string) => {
      // 書きかけの中身や、消して作り直す保存のしかたを拾わないよう、変化が落ち着いてから読む。
      clearTimeout(timers.get(name));
      timers.set(
        name,
        setTimeout(() => {
          timers.delete(name);
          runInBackground(async () => {
            marks.set(name, readMark(path.join(directory, name)));
            await onChange(name);
          }, onError);
        }, settleMilliseconds),
      );
    };
    const recheck = () => {
      try {
        const current = readMarks(directory);
        for (const name of new Set([...marks.keys(), ...current.keys()])) {
          if (marks.get(name) !== current.get(name)) {
            reportLater(name);
          }
        }
      } catch (error) {
        onError(error);
      }
    };
    const watcher = watch(directory, (_event, changedName) => {
      if (changedName !== null) {
        reportLater(path.basename(changedName));
      }
    });
    watcher.on("error", onError);
    rechecks.add(recheck);
    recheckAllLater();

    return () => {
      watcher.close();
      rechecks.delete(recheck);
      recheckAllLater();
      for (const timer of timers.values()) {
        clearTimeout(timer);
      }
    };
  };
