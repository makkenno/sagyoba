type Position = { readonly x: number; readonly y: number };

/** 下書きに残す1つの箱（flowchart のノード、クラス図のクラス）。 */
type DraftItem = { readonly id: string; readonly position: Position };

/** 動かしたがまだコピーしていない位置。元のテキストごと残し、テキストが変わったら使わない。 */
type StoredDraft = {
  readonly source: string;
  readonly positions: Readonly<Record<string, Position>>;
};

export type DraftStorage = {
  readonly clear: () => void;
  /** 元のテキストが同じ下書きがあれば、その位置を返す。 */
  readonly read: () => ReadonlyMap<string, Position> | undefined;
  readonly write: (items: readonly DraftItem[]) => void;
};

const keyPrefix = "atlas-canvas:draft:v1:";
const noDraft: StoredDraft | undefined = undefined;
const noPositions: ReadonlyMap<string, Position> | undefined = undefined;

/**
 * 図の位置の下書きを localStorage に残す。キーは元の Mermaid のテキストのハッシュ。
 * localStorage を使えないとき（プライベートモードなど）は、何も残さず動きを止めない。
 */
export function createDraftStorage(source: string): DraftStorage {
  const key = `${keyPrefix}${toHash(source)}`;

  return {
    clear: () => {
      tryStorage((storage) => {
        storage.removeItem(key);
      });
    },
    read: () => {
      const draft = tryStorage((storage) => parseDraft(storage.getItem(key)));
      return draft?.source === source ? new Map(Object.entries(draft.positions)) : noPositions;
    },
    write: (items) => {
      const draft: StoredDraft = {
        source,
        positions: Object.fromEntries(
          items.map((item) => [item.id, { x: item.position.x, y: item.position.y }]),
        ),
      };
      tryStorage((storage) => {
        storage.setItem(key, JSON.stringify(draft));
      });
    },
  };
}

function tryStorage<T>(action: (storage: Storage) => T): T | undefined {
  try {
    return action(window.localStorage);
  } catch {
    return undefined;
  }
}

function parseDraft(text: string | null): StoredDraft | undefined {
  if (text === null) return noDraft;
  const value: unknown = JSON.parse(text);
  if (!isRecord(value) || typeof value.source !== "string" || !isRecord(value.positions)) {
    return noDraft;
  }
  const positions = Object.entries(value.positions).filter((entry): entry is [string, Position] =>
    isPosition(entry[1]),
  );
  return { source: value.source, positions: Object.fromEntries(positions) };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isPosition(value: unknown): value is Position {
  return isRecord(value) && Number.isFinite(value.x) && Number.isFinite(value.y);
}

/** FNV-1a（32 ビット）。キーを短くするためだけに使い、一致は元のテキストで確かめる。 */
function toHash(text: string): string {
  let hash = 0x81_1c_9d_c5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.codePointAt(index) ?? 0;
    hash = Math.imul(hash, 0x01_00_01_93);
  }
  return new Uint32Array([hash])[0].toString(16).padStart(8, "0");
}
