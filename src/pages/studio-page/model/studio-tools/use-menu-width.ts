import { useState } from "react";
import { readMenuWidth } from "./menu-width";

declare module "react" {
  interface CSSProperties {
    readonly "--menu-width"?: string;
  }
}

/** 左のメニューの幅。引いているあいだは isDragging が true になる。 */
export function useMenuWidth() {
  const [{ isDragging, width }, setMenu] = useState(() => ({
    isDragging: false,
    width: readMenuWidth(),
  }));

  return {
    isDragging,
    resize: (next: number, isStillDragging: boolean) => {
      setMenu({ isDragging: isStillDragging, width: next });
    },
    /** studio-page.css が読む幅。画面の全体を囲む要素に付ける。 */
    style: { "--menu-width": `${width}px` },
    width,
  };
}
