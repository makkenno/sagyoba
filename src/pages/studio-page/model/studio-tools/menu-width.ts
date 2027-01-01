import { createStoredWidth } from "./stored-width";

/** studio-page.css の初めの幅とそろえる。 */
export const defaultMenuWidth = 252;
/** 一番上のキャラクターとボタンが、1行に収まる幅。名前は、入らなければ隠れる。 */
const minMenuWidth = 200;
const maxMenuWidth = 640;

/** 図やノートを見る所を、画面の半分は残す。 */
export function limitMenuWidth(width: number, windowWidth: number): number {
  const max = Math.min(maxMenuWidth, windowWidth / 2);
  return Math.round(Math.max(minMenuWidth, Math.min(width, max)));
}

export const { read: readMenuWidth, store: storeMenuWidth } = createStoredWidth(
  "sagyoba:menu-width",
  { initial: defaultMenuWidth, min: minMenuWidth },
);
