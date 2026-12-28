/** 図の種類ごとに違う、引き継ぐ行の読み方と書き方。 */
export type KeptLineRules = {
  /** 対象を持たず、そのまま残す行。 */
  readonly linePatterns: readonly RegExp[];
  /** 対象の前・対象（「,」区切り）・後に分ける書き方。 */
  readonly targetPatterns: readonly RegExp[];
  /** その行に書ける名前か。書けない名前を残すと、ファイル全体が読めなくなる。なければ、どの名前も書ける。 */
  readonly canWriteKey?: (key: string, line: string) => boolean;
  /** 波かっこの始まりを、深さに数えないか。中の行は、外の行と同じに扱う。 */
  readonly isTransparentBlock?: (line: string) => boolean;
  /** 波かっこの中の行も文として読むか。読まない図では、中の行は箱の中身になる。 */
  readonly hasNestedStatements?: boolean;
  /** 箱に付いた `:::名前` を、別の行に書き直す。`:::` のない図にはない。 */
  readonly toClassLine?: (key: string, classNames: string) => string;
};

/** 前のテキストに書かれた名前から、今の名前を引く。消えたものは undefined。 */
type ToKey = (rawName: string) => string | undefined;
type LineKeeper = (line: string) => readonly string[];

export const commentPattern = /^\s*%%(?!\{)(?!\s*layout\s)(?!\s*sagyoba-mode:)/u;
export const classDefPattern = /^\s*classDef\s/u;
export const accessibilityPattern = /^[ \t]*acc(?:Title[ \t]*:.*|Descr[ \t]*(?::.*|\{[^}]*\}))/gmu;
export const quotedTextPattern = /"[^"]*"/gu;
/** `A:::name`、`A[名前]:::name`、`A@{ … }:::name` の、ID と class の名前。 */
export const inlineClassPattern =
  /([\p{L}\p{N}_]+(?:-[\p{L}\p{N}_]+)*)(?:~[^~]+~)?(?:@?[[({>]+[^\])}]*[\])}]+)?:::([\p{L}\p{N}_-]+(?:,[\p{L}\p{N}_-]+)*)/gu;
const directionPattern = /^\s*direction\s+(?:TB|TD|BT|LR|RL)\s*;?\s*$/u;

/** 「前、対象（,区切り）、後」に分けた行の対象を付け替える。対象が残らない行は書かない。 */
export function keepTargets(
  match: RegExpExecArray | null,
  toTarget: (target: string) => number | string | undefined,
): readonly string[] {
  if (match === null) return [];
  const [, before, targets, after] = match;
  const kept = targets
    .split(",")
    .map((target) => toTarget(target.trim()))
    .filter((target) => target !== undefined);

  return kept.length === 0 ? [] : [`${before}${kept.join(",")}${after}`];
}

type KeptLines = {
  readonly footer: readonly string[];
  /** 図の種類の行のすぐ後に書く行。 */
  readonly header: readonly string[];
};

/** 図が持たない行のうち、前のテキストから引き継ぐもの。消えたものだけを指す行は除く。 */
export function toKeptDiagramLines(
  previousText: string,
  rules: KeptLineRules,
  toKey: ToKey,
): KeptLines {
  const lines = toStatementLines(previousText, rules);
  const toWritableKey = (rawName: string, line: string) => {
    const key = toKey(rawName);
    return key === undefined || rules.canWriteKey?.(key, line) === false ? undefined : key;
  };
  const keepers: readonly LineKeeper[] = [
    (line) => (rules.linePatterns.some((pattern) => pattern.test(line)) ? [line] : []),
    ...rules.targetPatterns.map(
      (pattern): LineKeeper =>
        (line) =>
          keepTargets(pattern.exec(line), (rawName) => toWritableKey(rawName, line)),
    ),
    (line) => keepInlineClasses(line, rules, toWritableKey),
  ];

  return {
    footer: [
      ...(previousText.match(accessibilityPattern) ?? []),
      ...lines.flatMap(({ text }) =>
        commentPattern.test(text) ? [text] : keepers.flatMap((keep) => keep(text)),
      ),
    ],
    header: lines
      .filter(({ depth, text }) => depth === 0 && directionPattern.test(text))
      .map(({ text }) => text),
  };
}

type StatementLine = { readonly depth: number; readonly text: string };

/** 文の行を、波かっこの深さと一緒に並べる。箱の中身の行は、文ではないので除く。 */
function toStatementLines(text: string, rules: KeptLineRules): readonly StatementLine[] {
  // 開いている波かっこ。数は、中の行の深さに足す分。
  const openBlocks: number[] = [];
  const toDepth = () => openBlocks.reduce((sum, weight) => sum + weight, 0);
  const lines = text.split(/\r?\n/u).map((line) => {
    if (commentPattern.test(line)) return { depth: toDepth(), text: line };
    if (line.trim() === "}") openBlocks.pop();
    const statement = { depth: toDepth(), text: line };
    if (line.trimEnd().endsWith("{")) {
      openBlocks.push(rules.isTransparentBlock?.(line) === true ? 0 : 1);
    }
    return statement;
  });
  return rules.hasNestedStatements === true
    ? lines
    : lines.filter((line) => line.depth === 0 || commentPattern.test(line.text));
}

/** 箱の行は書き直すので、箱に付いた `:::名前` は別の行にして残す。 */
function keepInlineClasses(
  line: string,
  { toClassLine }: KeptLineRules,
  toWritableKey: (rawName: string, line: string) => string | undefined,
): readonly string[] {
  if (toClassLine === undefined) return [];
  return [...line.replaceAll(quotedTextPattern, "").matchAll(inlineClassPattern)].flatMap(
    ([, rawName, classNames]) => {
      const key = toWritableKey(rawName, line);
      return key === undefined ? [] : [toClassLine(key, classNames)];
    },
  );
}
