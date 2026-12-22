import { randomBytes, timingSafeEqual } from "node:crypto";
import { SyncKeySchema, toSyncSubprotocol } from "#shared/values.ts";
import type { SyncKey } from "#shared/values.ts";

/** 推測できない合言葉（256ビット）を作る。 */
export const createSyncKey = (): SyncKey =>
  SyncKeySchema.parse(randomBytes(32).toString("base64url"));

/** 渡された副プロトコルの名前が、この合言葉のものか。かかる時間から合言葉を推測されないように比べる。 */
export const isSyncKey = (subprotocol: string | undefined, key: SyncKey): boolean => {
  const expected = Buffer.from(toSyncSubprotocol(key));
  const received = Buffer.from(subprotocol ?? "");
  return received.length === expected.length && timingSafeEqual(received, expected);
};
