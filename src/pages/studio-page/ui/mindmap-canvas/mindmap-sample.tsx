import { layoutMindmap, type MindmapBranch } from "../../../../entities/flowchart";
import "./mindmap-canvas.css";

const margin = 8;

/** 「新規作成」に出す、枝を右へ広げた見本。Mermaid の描き方は向きが違うので、画面と同じ並べ方で描く。 */
export function MindmapSample({ code }: { readonly code: string }) {
  const branches = toBranches(code);
  const boxes = layoutMindmap(branches);
  const placed = [...boxes.values()];
  const top = Math.min(...placed.map(({ y }) => y)) - margin;
  const bottom = Math.max(...placed.map(({ height, y }) => y + height)) + margin;
  const right = Math.max(...placed.map(({ width, x }) => x + width)) + margin;
  return (
    <span aria-hidden="true" className="diagram-sample mindmap-sample">
      <svg viewBox={`${-margin} ${top} ${right + margin} ${bottom - top}`}>
        {branches.flatMap(({ id, label, parentId }) => {
          const box = boxes.get(id);
          const parent = boxes.get(parentId ?? "");
          if (box === undefined) return [];
          const middle = box.y + box.height / 2;
          return (
            <g data-root={parentId === undefined} key={id}>
              {parent !== undefined && <path d={toCurve(parent, { x: box.x, y: middle })} />}
              <rect height={box.height} rx="6" width={box.width} x={box.x} y={box.y} />
              <text x={box.x + box.width / 2} y={middle}>
                {label}
              </text>
            </g>
          );
        })}
      </svg>
    </span>
  );
}

function toCurve(
  parent: {
    readonly height: number;
    readonly width: number;
    readonly x: number;
    readonly y: number;
  },
  end: { readonly x: number; readonly y: number },
): string {
  const start = { x: parent.x + parent.width, y: parent.y + parent.height / 2 };
  const middle = (start.x + end.x) / 2;
  return `M${start.x} ${start.y}C${middle} ${start.y} ${middle} ${end.y} ${end.x} ${end.y}`;
}

/** 見本の文は記号を使わないので、字下げだけで枝を読む。 */
function toBranches(code: string): readonly MindmapBranch[] {
  const lines = code.split("\n").slice(1);
  return lines.map((line, index) => {
    const parent = lines.findLastIndex((item, at) => at < index && toDepth(item) < toDepth(line));
    return {
      id: String(index),
      label: line.trim(),
      parentId: parent === -1 ? undefined : String(parent),
    };
  });
}

function toDepth(line: string): number {
  return line.length - line.trimStart().length;
}
