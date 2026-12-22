import {
  hasFlowchartChanges,
  mergeDiagramFile,
  toDiagramFileKey,
  type StudioFile,
  type FlowchartChanges,
} from "../../../../entities/flowchart";
import type { FileWriteResult, SyncedFiles } from "#shared/sync-protocol.ts";
import type { FileVersion } from "#shared/synced-file.ts";
import type { SyncedFileName } from "#shared/values.ts";
import { withIdentity } from "./file-identity";
import { FileSyncEntries } from "./file-sync-entries";
import {
  forgetOutdatedTexts,
  holdUnconfirmedWrite,
  matchFileSource,
  readDiagram,
  startFromSource,
  startWrite,
  toRestoredEntry,
  type Entry,
  type FileSyncHost,
  type NewFilePlace,
} from "./file-sync-entry";

/**
 * .mmd と .md のファイルを、画面の図とノートに、両方向に同期する。
 * - 画面の編集は、1つずつ順にファイルへ書く。もとにした版がファイルと違えば、サーバーは書かない。
 * - ファイルの変更は、まだ書いていない編集がないときだけ図に重ねる。あるときは上書きせず、止めて選んでもらう。
 */
export class FileSyncSession {
  readonly files: FileSyncEntries;
  readonly #host: FileSyncHost;
  #isConnected = false;

  constructor(host: FileSyncHost) {
    this.files = new FileSyncEntries(host);
    this.#host = host;
  }

  /** 接続が切れた。つながり直すまで送らず、送りかけの中身は次の一覧で書けたかを確かめる。 */
  disconnect(): void {
    this.#isConnected = false;
    for (const entry of this.files.values()) holdUnconfirmedWrite(entry);
  }

  /** サーバーにつながった。今あるファイルを読み、knownIds のうちファイルがない図を知らせる。 */
  async receiveFiles(
    { directoryKey, files }: Pick<SyncedFiles, "directoryKey" | "files">,
    knownIds: readonly string[],
  ): Promise<void> {
    this.files.openDirectory(directoryKey);
    this.#isConnected = true;
    for (const file of files) {
      // 同じ図への適用が重ならないよう、順に読む。
      // oxlint-disable-next-line no-await-in-loop
      await this.#receive(file, false);
    }
    const ids = new Set(files.map((file) => this.files.toId(file.name)));
    for (const id of knownIds) {
      const name = this.files.toSyncedName(id);
      if (name === undefined || ids.has(id)) continue;
      // 同じ図への適用が重ならないよう、順に確かめる。
      // oxlint-disable-next-line no-await-in-loop
      await this.#receiveAbsence(id, name);
    }
  }

  /** 一覧にないファイル。一度も書いていなければ、切れているあいだに作った図なので、新しく書く。 */
  async #receiveAbsence(id: string, name: SyncedFileName): Promise<void> {
    if (this.#host.records.read(id) !== undefined) {
      this.#markMissing(id, name);
      return;
    }
    const unwritten = await readDiagram(this.#host, id);
    if (unwritten !== undefined) this.startFile(unwritten, name);
  }

  async receiveFile(file: FileVersion): Promise<void> {
    if (!this.files.isOpen || this.files.isForgotten(file)) return;
    await this.#receive(file, !this.files.has(this.files.toId(file.name)));
  }

  receiveRemoval(name: SyncedFileName): void {
    const id = this.files.toId(name);
    const entry = this.files.get(id);
    this.files.confirmRemoval(id);
    // この画面で消した図は、もう覚えていない。書き込みの途中なら、サーバーの結果に任せる。
    if (entry !== undefined && entry.inFlight === undefined) this.#markMissing(id, name);
  }

  #markMissing(id: string, name: SyncedFileName): void {
    const entry = this.files.ensure(id, name);
    entry.remote = undefined;
    this.files.setProblem(id, { kind: "missing", name });
  }

  async receiveWriteResult(result: FileWriteResult): Promise<void> {
    const id = this.files.toId(result.name);
    const entry = this.files.get(id);
    const sent = entry?.inFlight;
    if (entry === undefined || sent === undefined) return;
    entry.inFlight = undefined;

    if (result.kind === "written") {
      this.files.markSynced(id, entry, sent.diagram, { ...result, text: sent.text });
      this.#flush(entry);
      return;
    }
    if (result.kind === "failed") {
      this.files.setProblem(id, { kind: "failed", message: result.message, name: entry.name });
      return;
    }
    entry.remote = result.file;
    // 接続が切れる前に送った同じ中身が、もう書かれていた。
    if (result.file?.text === sent.text) {
      this.files.markSynced(id, entry, sent.diagram, result.file);
      this.#flush(entry);
      return;
    }
    await this.#reportConflict(id, entry);
  }

  /** 図が保存された。ファイルの図で、ファイルと違っていれば書く。 */
  notifySaved(diagram: StudioFile): void {
    const entry = this.files.get(diagram.id);
    if (entry === undefined) return;
    entry.desired = diagram;
    this.#flush(entry);
  }

  /** 新しいファイルとして書く図を受け取る。図は toId(name) の ID で保存しておく。 */
  startFile(
    diagram: StudioFile,
    name: SyncedFileName,
    { folder, source }: NewFilePlace = {},
  ): void {
    const entry = this.files.ensure(diagram.id, name);
    if (folder !== undefined) entry.folder = folder;
    if (source !== undefined) startFromSource(entry, source);
    this.notifySaved(diagram);
  }

  /** 同期が止まったとき、画面の図でファイルを上書きする（なければ作り直す）。 */
  keepDiagram(diagram: StudioFile): void {
    const entry = this.files.get(diagram.id);
    if (entry === undefined) return;
    this.files.setProblem(diagram.id);
    entry.desired = diagram;
    entry.syncedKey = undefined;
    this.#flush(entry);
  }

  /** 同期が止まったとき、ファイルの図を使う。画面の図は「元に戻す」で戻せる。 */
  async keepFile(id: string): Promise<void> {
    const entry = this.files.get(id);
    if (entry?.remote === undefined) return;
    await this.#apply(id, entry, entry.remote, true);
  }

  /** 消した図を忘れる。返した関数に図を渡すと、同じフォルダなら、消す前の書き方でファイルを作り直す。 */
  forget(id: string): (diagram: StudioFile) => void {
    const entry = this.files.get(id);
    const record = this.#host.records.read(id);
    this.files.forget(id);
    this.#host.records.remove(id);
    this.#host.onProblem(id);
    return (diagram) => {
      if (entry === undefined || this.files.toSyncedName(id) === undefined) return;
      if (record !== undefined) this.#host.records.write(id, record);
      this.files.restore(id, toRestoredEntry(entry, diagram));
      this.notifySaved(diagram);
    };
  }

  async #receive(file: FileVersion, isNew: boolean): Promise<void> {
    const id = this.files.toId(file.name);
    const entry = this.files.ensure(id, file.name);
    // 書き込みの途中なら、ぶつかったかどうかはサーバーの結果で分かる。
    if (entry.inFlight !== undefined) return;
    this.#confirmLostWrite(id, entry, file);
    if (entry.remote?.revision === file.revision && entry.problem === undefined) {
      // 切れているあいだの編集があれば、ここで書く。
      this.#flush(entry);
      return;
    }
    entry.remote = file;
    await this.#apply(id, entry, file, false);
    if (isNew && entry.problem === undefined) this.#host.onFileCreated(id);
  }

  /** 接続が切れる前に送った中身が、ファイルに書かれていたら、同期できたことにする。 */
  #confirmLostWrite(id: string, entry: Entry, file: FileVersion): void {
    const { unconfirmed } = entry;
    entry.unconfirmed = undefined;
    if (unconfirmed?.text === file.text)
      this.files.markSynced(id, entry, unconfirmed.diagram, file);
  }

  async #apply(id: string, entry: Entry, file: FileVersion, force: boolean): Promise<void> {
    if (!force && (await this.#isUnchanged(id, entry, file))) return;
    const imported = await this.#import(id, entry, file);
    // 読んでいるあいだに次の変更が届いていたら、そちらに任せる。
    if (imported === undefined || entry.remote !== file) return;
    const record = this.#host.records.read(id);
    const syncedKey = entry.syncedKey ?? record?.key;
    const outcome: { changes?: FlowchartChanges; unsaved?: StudioFile } = {};

    await this.#host.applyDiagram(id, (current): StudioFile | undefined => {
      const currentKey = current === undefined ? undefined : toDiagramFileKey(current);
      const merged = mergeDiagramFile({ code: file.text, current, imported });
      const diagram = withIdentity(merged.diagram, current, id, entry.name);
      const nextKey = toDiagramFileKey(diagram);
      // 図がファイルと同じ中身なら、記録と違ってもぶつかっていない。
      // ほかのタブで作った図や、書けたという返事が届く前に読み直した図がそうなる。
      if (!force && ![undefined, syncedKey, nextKey].includes(currentKey)) {
        outcome.unsaved = current;
        matchFileSource(entry, current, imported, file);
        return undefined;
      }
      forgetOutdatedTexts(entry, current, diagram);
      // 保存の知らせが来る前に記録し、読んだばかりの図をファイルへ書き戻さないようにする。
      this.files.markSynced(id, entry, diagram, file);
      this.files.setProblem(id);
      if (current !== undefined) outcome.changes = merged.changes;
      return currentKey === nextKey ? undefined : diagram;
    });

    this.#finishApply(id, entry, outcome, record?.revision);
  }

  /** 前に一致したときから、ファイルも図も変わっていなければ、読み直さずに一致とする。 */
  async #isUnchanged(id: string, entry: Entry, file: FileVersion): Promise<boolean> {
    const record = this.#host.records.read(id);
    if (record?.revision !== file.revision) return false;
    const current = await readDiagram(this.#host, id);
    if (current === undefined || entry.remote !== file) return false;
    if (toDiagramFileKey(current) !== record.key) return false;
    this.files.markSynced(id, entry, current, file);
    this.files.setProblem(id);
    return true;
  }

  #finishApply(
    id: string,
    entry: Entry,
    { changes, unsaved }: { changes?: FlowchartChanges; unsaved?: StudioFile },
    recordedRevision: string | undefined,
  ): void {
    if (unsaved !== undefined) this.#keepEdits(id, entry, unsaved, recordedRevision);
    if (changes !== undefined && hasFlowchartChanges(changes)) {
      this.#host.onChangesApplied(id, changes);
    }
  }

  /** 書いていない編集がある。ファイルが前回のままなら編集を書き、変わっていれば止めて選んでもらう。 */
  #keepEdits(
    id: string,
    entry: Entry,
    diagram: StudioFile,
    recordedRevision: string | undefined,
  ): void {
    entry.desired = diagram;
    if (entry.remote !== undefined && entry.remote.revision === recordedRevision) {
      this.files.setProblem(id);
      this.#flush(entry);
      return;
    }
    this.files.setProblem(id, { kind: "conflict", name: entry.name });
  }

  async #import(id: string, entry: Entry, file: FileVersion): Promise<StudioFile | undefined> {
    try {
      return await this.#host.importText(file.text, file.name);
    } catch (error) {
      if (entry.remote === file) {
        const message = error instanceof Error ? error.message : String(error);
        this.files.setProblem(id, { kind: "invalid", message, name: entry.name });
      }
      return undefined;
    }
  }

  async #reportConflict(id: string, entry: Entry): Promise<void> {
    const { remote } = entry;
    if (remote === undefined) {
      this.files.setProblem(id, { kind: "missing", name: entry.name });
      return;
    }
    const imported = await this.#import(id, entry, remote);
    if (imported === undefined || entry.remote !== remote) return;
    matchFileSource(entry, entry.desired, imported, remote);
    this.files.setProblem(id, { kind: "conflict", name: entry.name });
  }

  #flush(entry: Entry): void {
    const request = this.#isConnected ? startWrite(entry) : undefined;
    if (request !== undefined) this.#host.sendWrite(request);
  }
}
