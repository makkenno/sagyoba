import { useEffect, useState, type PointerEvent } from "react";

/** 指で押したときは、離した少し後にクリックが届く。それまで並びを変えないための長さ。 */
const clickWaitMilliseconds = 300;

/** 押し終わりの合図。ドラッグや右クリックのメニューが始まると、pointerup は届かないことがある。 */
const releaseEvents = ["pointerup", "pointercancel", "dragstart", "contextmenu"] as const;

type Press<Value> = { readonly isDown: boolean; readonly value: Value };

/**
 * 押しているあいだは、押し始めたときの値を返し続ける。
 * 途中で行が動くと、押した行と離した行が別になり、クリックにならない。
 */
export function useHeldWhilePressed<Value>(latest: Value) {
  const [press, setPress] = useState<Press<Value>>();

  useEffect(() => {
    if (press === undefined) return () => {};
    if (!press.isDown) {
      const timer = setTimeout(() => {
        setPress(undefined);
      }, clickWaitMilliseconds);
      return () => {
        clearTimeout(timer);
      };
    }
    const listening = new AbortController();
    for (const type of releaseEvents) {
      window.addEventListener(
        type,
        () => {
          setPress({ isDown: false, value: press.value });
        },
        { capture: true, signal: listening.signal },
      );
    }
    return () => {
      listening.abort();
    };
  }, [press]);

  return {
    onPointerDown: ({ button, currentTarget, target }: PointerEvent<HTMLElement>) => {
      // 行のメニューは画面の別の所に出るが、React のイベントはここにも届く。
      const isInside = target instanceof Node && currentTarget.contains(target);
      if (button !== 0 || !isInside) return;
      // 離した直後にまた押したときは、今見えている並びのまま続ける。
      setPress({ isDown: true, value: press === undefined ? latest : press.value });
    },
    value: press === undefined ? latest : press.value,
  };
}
