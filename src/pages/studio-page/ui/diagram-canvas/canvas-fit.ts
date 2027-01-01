import type { FitViewOptions } from "@xyflow/react";

/** 図を映すときに端に空ける余白（px）。下は、重ねて置いた道具箱に図が隠れないように広く空ける。 */
export const canvasPadding = { bottom: 88, left: 56, right: 32, top: 40 } as const;

/** 図の全体を映すときの見せ方。 */
export const canvasFitOptions = {
  maxZoom: 1.25,
  padding: {
    bottom: `${canvasPadding.bottom}px`,
    left: `${canvasPadding.left}px`,
    right: `${canvasPadding.right}px`,
    top: `${canvasPadding.top}px`,
  },
} as const satisfies FitViewOptions;

/** どこまで小さくできるか。大きな図でも、全体が映るようにする。 */
export const canvasMinZoom = 0.2;

type FittableCanvas = { readonly fitView: (options?: FitViewOptions) => Promise<boolean> };

/**
 * 図の全体が映るように、なめらかに動かす。
 * 動いている途中でスクロールすると、React Flow は終わりを知らせない。待つと先へ進めなくなるので、終わりは返さない。
 */
export function fitCanvas(canvas: FittableCanvas | undefined): void {
  void canvas?.fitView({ ...canvasFitOptions, duration: 200 });
}
