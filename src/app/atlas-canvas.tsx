/**
 * HTML に埋め込む図の入口。`vp run build:embed` で dist-embed/atlas-canvas.js の1ファイルになる。
 * `<script src="atlas-canvas.js"></script>` を読み込むと、ページの `<pre class="atlas-diagram">` を
 * sagyoba と同じ、ドラッグで動かせる図に置き換える。あとから足した図は `AtlasCanvas.mount()` で描く。
 */
import { mountAtlasDiagrams } from "./atlas-canvas/mount-atlas-diagrams";

if (document.readyState === "loading") {
  document.addEventListener(
    "DOMContentLoaded",
    () => {
      mountAtlasDiagrams();
    },
    { once: true },
  );
} else {
  mountAtlasDiagrams();
}

export { mountAtlasDiagrams as mount };
