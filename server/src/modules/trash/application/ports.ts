import type { TrashKeep } from "#shared/trash.ts";
import type { ImageName, StepsId } from "#shared/values.ts";
import type {
  StoredImage,
  StoredSteps,
  TrashItem,
  TrashName,
  UnusedSince,
} from "../domain/stored-items.ts";

/** ごみ箱と、コメントに添えた画像の置き場所。 */
export interface TrashRepository {
  /** 使っているものを読めなかったときは、消さないよう、使っていることにする。 */
  readonly listImages: () => Promise<readonly StoredImage[]>;
  readonly listItems: () => Promise<readonly TrashItem[]>;
  /** 返事が残っているか分からないときは、消さないよう、残っていることにする。 */
  readonly listSteps: () => Promise<readonly StoredSteps[]>;
  readonly readUnusedSince: () => Promise<UnusedSince>;
  readonly removeImage: (name: ImageName) => Promise<void>;
  readonly removeItem: (name: TrashName) => Promise<void>;
  readonly removeSteps: (id: StepsId) => Promise<void>;
  readonly writeUnusedSince: (unused: UnusedSince) => Promise<void>;
}

/** 自動で消すまでの日数の設定。 */
export interface TrashKeepStore {
  readonly read: () => Promise<TrashKeep>;
  readonly write: (keep: TrashKeep) => Promise<void>;
}
