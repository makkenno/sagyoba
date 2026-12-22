/** ファイルと図が最後に一致したときの記録。ページを開き直しても、書いていない編集を見分けるために残す。 */
export type SyncRecord = { readonly key: string; readonly revision: string };

export type SyncRecordStorage = {
  readonly read: (id: string) => SyncRecord | undefined;
  readonly remove: (id: string) => void;
  readonly write: (id: string, record: SyncRecord) => void;
};

const storageKeyPrefix = "sagyoba:file-sync:";

export function createSyncRecordStorage(storage: Storage): SyncRecordStorage {
  return {
    read: (id) => parseRecord(storage.getItem(`${storageKeyPrefix}${id}`) ?? ""),
    remove: (id) => {
      storage.removeItem(`${storageKeyPrefix}${id}`);
    },
    write: (id, record) => {
      storage.setItem(`${storageKeyPrefix}${id}`, JSON.stringify(record));
    },
  };
}

function parseRecord(text: string): SyncRecord | undefined {
  if (text === "") return undefined;
  const value: unknown = JSON.parse(text);
  if (typeof value !== "object" || value === null) return undefined;
  if (!("key" in value) || !("revision" in value)) return undefined;
  return typeof value.key === "string" && typeof value.revision === "string"
    ? { key: value.key, revision: value.revision }
    : undefined;
}
