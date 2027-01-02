import { useEffect, useState, type PointerEvent } from "react";

/** 指で押したときは、離した少し後にクリックが届く。クリックにならなかったときに、待つのをやめるまでの長さ。 */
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
    const listening = new AbortController();
    const { signal } = listening;
    const release = () => {
      setPress(undefined);
    };
    // 行がクリックを受け取った後なら、もう止めなくてよい。消したファイルの行も、すぐに消す。
    window.addEventListener("click", release, { signal });
    for (const type of press.isDown ? releaseEvents : []) {
      window.addEventListener(
        type,
        () => {
          setPress({ isDown: false, value: press.value });
        },
        { capture: true, signal },
      );
    }
    const timer = press.isDown ? undefined : setTimeout(release, clickWaitMilliseconds);
    return () => {
      listening.abort();
      clearTimeout(timer);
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
