import { DiffPathSchema, type DiffPath, type RawLine } from "./diff-values.ts";

const escapes: Readonly<Record<string, number>> = {
  '"': 34,
  "\\": 92,
  a: 7,
  b: 8,
  f: 12,
  n: 10,
  r: 13,
  t: 9,
  v: 11,
};

/** `--- a/src/x.ts` などに書いてあるパス。ファイルがない側（/dev/null）なら undefined。 */
export function readDiffPath(written: RawLine): DiffPath | undefined {
  const path = written.startsWith('"') ? unquote(written) : written.replace(/\t.*$/u, "");
  return path === "/dev/null" ? undefined : withoutSide(path);
}

/** `diff --git a/x b/x` のパス。名前の変わったファイルなら、後の名前を返す。 */
export function readGitLinePath(line: RawLine): DiffPath {
  const paths = line.replace(/^diff --(?:git|cc|combined) /u, "");
  const quoted = /"(?:[^"\\]|\\.)*"$/u.exec(paths)?.[0];
  if (quoted !== undefined) return withoutSide(unquote(quoted));
  // 空白を含む名前でも切り分けられるよう、前と後が同じ長さになる所で分ける。
  const middle = (paths.length - 1) / 2;
  const [before, after] = [paths.slice(0, middle), paths.slice(middle + 1)];
  if (paths[middle] === " " && withoutSide(before) === withoutSide(after)) {
    return withoutSide(after);
  }
  return withoutSide(/ (?<after>b\/.*)$/u.exec(paths)?.groups?.after ?? paths);
}

/** 引用符で囲んだ名前を戻す。Git は、日本語の名前をバイトごとの8進数で書く。 */
export function unquote(line: unknown): DiffPath {
  const written = String(line);
  if (!/^".*"$/u.test(written)) return DiffPathSchema.parse(written);
  const encoder = new TextEncoder();
  const bytes = [...written.slice(1, -1).matchAll(/\\(?<octal>[0-7]{3})|\\(?<mark>.)|[^\\]+/gu)];
  const decoded = new TextDecoder().decode(
    Uint8Array.from(
      bytes.flatMap(({ 0: text, groups }) => {
        if (groups?.octal !== undefined) return [Number.parseInt(groups.octal, 8)];
        const code = groups?.mark === undefined ? undefined : escapes[groups.mark];
        return code === undefined ? Array.from(encoder.encode(text)) : [code];
      }),
    ),
  );
  return DiffPathSchema.parse(decoded);
}

/** 変更前か変更後かを表す、先頭の a/ や b/ を外す。 */
function withoutSide(path: unknown): DiffPath {
  return DiffPathSchema.parse(String(path).replace(/^[abciow]\//u, ""));
}
