# similarity-ts によるリファクタリング調査

調査日: 2026-09-17。未コミット・未追跡のソースも含む作業ツリーを分析した結果です。
初回調査後、以下の優先候補をリファクタリングしました。調査時の数値・行番号は実施前のものです。

## 実施結果

- `ordered-items.ts` に隣接要素の order 交換と次の order 計算を集約しました。
  ノード・参加者・メッセージの移動は、境界で元の diagram を返す挙動を維持しています。
- グループ階層判定を entities の公開 API にし、Inspector から再利用しています。
- `MessageChangeInput` を `sequence-message-types.ts` に集約しました。
- 7 箇所の ID 採番を `diagram-element-id.ts` に集約しました。
- 削除・履歴ショートカットの編集対象判定を `keyboard-target.ts` に集約しました。
  コピー側の異なるイベント処理は維持しています。

同じ条件で再解析した結果、関数は **3 クラスター＋3 ペア → 2 クラスター＋2 ペア**、
名前付き型同士の候補は **8 ペア → 7 ペア**になりました。
残った候補は、下記「今は共通化しない候補」とキーボード Hook 全体の構造類似です。
コピー時の `nextOrder` は空配列で 0 を返すため、1 から始まる共通関数には置き換えていません。

## 導入と再実行

[mizchi/similarity](https://github.com/mizchi/similarity) の
[v0.5.0 公式リリース](https://github.com/mizchi/similarity/releases/tag/v0.5.0) を固定して使用します。
同名の時系列分析用 Python パッケージとは別のツールです。

```sh
pnpm run setup:similarity
pnpm run check:similarity
pnpm run check:similarity:types
pnpm run check:similarity --print
```

`setup:similarity` は macOS arm64 / Linux x86_64 用の公式アーカイブを取得し、
固定した SHA-256 を検証してから TypeScript 用バイナリと LICENSE を
`node_modules/.cache/similarity-ts/0.5.0/` に配置します。必要なコマンドは
Bash、curl、tar、install、sha256sum または shasum です。実行確認済み環境は macOS arm64 です。
`node_modules` を削除した場合は再セットアップしてください。解析自体にネットワークは不要です。

他の環境では Rust を用意し、次のコマンドで同じ配置にインストールできます。

```sh
cargo install similarity-ts --version 0.5.0 --locked
mkdir -p node_modules/.cache/similarity-ts/0.5.0
install -m 755 "$(command -v similarity-ts)" node_modules/.cache/similarity-ts/0.5.0/similarity-ts
```

関数解析は `src`、閾値 0.85、最小 10 行、`--no-types --no-fast` で実行します。
型解析は閾値 0.9、`--no-functions --types` です。
両方とも `*.test.ts` / `*.test.tsx` を除外し、テストの反復記述によるノイズを抑えます。
`--no-fast` は関数解析の事前フィルタを無効にしますが、検出の網羅性は保証しません。
`--fail-on-duplicates` は指定せず、既存の `check:quality` にも追加していません。
候補が出るだけで CI を失敗させる運用にはしていません。

## 初回調査の結果と優先順位

168 ファイルを解析し、関数は **3 クラスターと独立した 3 ペア**を検出しました。
クラスター内の全関数が互いに類似しているとは限りません。
型解析では名前付き型同士に 8 ペアの候補があり、ほかにインライン型との比較結果もあります。
以下は候補のソースを確認したうえでの提案です。類似度はツールの構造評価であり、動作の一致率ではありません。

| 優先度 | 対象                                                           | 根拠                                   | 提案                                  |
| ------ | -------------------------------------------------------------- | -------------------------------------- | ------------------------------------- |
| 高     | `moveNode` / `moveSequenceParticipant` / `moveSequenceMessage` | 3 関数のクラスター平均 95.50%          | 隣接要素との `order` 交換を共通化     |
| 高     | 2 箇所の `isDescendantGroup`                                   | 89.44%、実装は同一                     | entities の判定を公開し UI から再利用 |
| 高     | 2 箇所の `MessageChangeInput`                                  | 100%                                   | メッセージ編集用の型定義を一本化      |
| 中     | 7 箇所の `createAvailableId`                                   | ツールでは未検出。検索と実装確認で補足 | entities 内の ID 採番関数に集約       |
| 中     | 削除・履歴・コピーのキーボード処理                             | クラスター平均 88.88%                  | まず編集対象判定だけを共通化          |

### 1. 隣接要素との order 交換

対象は `src/entities/flowchart/model/flowchart-diagram.ts:162` と
`sequence-diagram.ts:62`、`sequence-diagram.ts:186` です。
いずれも order 順で隣接要素を探し、元の配列の 2 要素の order だけを交換しています。

同じ model 内に `ordered-items.ts` を設け、
`swapAdjacentOrder<T extends { readonly id: string; readonly order: number }>(items, id, offset)`
を抽出する案を推奨します。方向から `-1 | 1` への変換と diagram の更新は各操作に残します。
配列自体を並べ替えたり、order を連番に振り直したりしないことが重要です。
境界や未知 ID で元の diagram を返す挙動、変更しない要素の参照も維持します。

実装時は先頭・末尾・未知 ID・非連番 order・元の配列順の維持を確認し、
既存の flowchart / sequence の操作テストを実行します。

### 2. グループ階層判定

`src/entities/flowchart/model/flowchart-group.ts:136` と
`src/pages/studio-page/ui/flowchart-inspector/group-inspector.tsx:180` に同一の再帰処理があります。
model の `isDescendantGroup` を公開し、`entities/flowchart/index.ts` 経由で UI から使用します。
UI が選択肢から除外する条件と、実際の親変更を許可する条件のずれを防げます。

既存の `flowchart-group.test.ts` で、多段の親子関係と子孫への移動拒否を確認します。
循環データ対策を追加する場合は、単なる抽出とは分けて仕様とテストを定めます。

### 3. メッセージ編集型

`src/pages/studio-page/ui/sequence-message-fields.tsx:17` と
`sequence-canvas-geometry.ts:16` に、同名・同構造の `MessageChangeInput` があります。
既存の `sequence-message-types.ts` に集約し、Canvas と Inspector の利用箇所を更新します。
必要なら `SequenceDiagram["messages"][number]` から編集可能な 4 フィールドを `Pick` します。
型定義だけの変更なので型チェックで検証でき、実行時テストの追加は不要です。

### 4. ID 採番と小さな順序関数

`src/entities/flowchart/model/` の `flowchart-diagram.ts`、`flowchart-edge.ts`、
`sequence-diagram.ts`、`sequence-diagram-extension.ts`、`class-diagram-editing.ts`、
`er-diagram-editing.ts`、`state-diagram-editing.ts` に同一の `createAvailableId` があります。
`diagram-element-id.ts` に集約するのが適切です。7 個の実装を 1 個にでき、
`getNextOrder` / `nextOrder` も前述の `ordered-items.ts` に集約できます。

既存の `${prefix}_${index}` と最小の空き番号を使う規則を保ちます。
グループだけは `group-1` 形式なので、今回の共通化には巻き込まず、ID 形式を維持します。
採番の衝突・欠番と既存の各 diagram 操作テストを確認します。

この候補は今回の similarity-ts の出力には現れていません。
検出件数をコード中の全重複数として扱わず、同名関数の検索を併用します。

### 5. キーボード処理

`use-delete-selection-shortcut.ts` と `use-history-shortcuts.ts` に同じ
`isEditableTarget` があります。ページの model 内の `keyboard-target.ts` などに抽出するのが第一段階です。

`ui/flowchart-canvas/use-canvas-clipboard.ts` にも近い判定がありますが、こちらは
`closest()` で入力要素の子孫も判定し、リスナーは window ではなく Canvas に登録します。
修飾キー、連打抑制、イベント伝播にも違いがあるため、3 つの Hook 全体の汎用化は勧めません。
コピー側を合流させるなら、入力欄・contenteditable・role=textbox の子要素、
Canvas 外のキー操作を確認してから判定仕様を統一します。

## 今は共通化しない候補

- `toClassRelationLine` / `useDiagramEditor` / `useCanvasAutoLayout` は平均 86.40% の
  クラスターとして出ますが、文字列生成・編集状態管理・非同期レイアウトで責務が異なります。
- `addSequenceMessage` / `addSequenceExtension` は 90% ですが、order の計算対象が
  messages 単独か messages と extensions の両方かで異なります。生成関数全体を統合しません。
- `toEndpointSidePoint` / `toEndpointCenter` は 96.18% ですが、計算する座標と
  未検出時の戻り値が異なります。現状の 16〜17 行では抽象化の利益は小さいと判断します。
- `{ x, y }` や `{ x, y, width, height }` の型一致だけで、全 diagram の座標型を統合しません。
  `byOrder` のような 1 行の比較も、共通関数を置く場所が自然に定まる場合に限ります。

## 検証

今回追加したセットアップは `bash -n` と実インストールで確認しました。
公式アーカイブの SHA-256 検証、バージョン表示、関数解析、型解析が成功しています。
リファクタリングでは、非連番 order の交換・配列順と参照の維持・境界と未知 ID・
ID の衝突と欠番・多段グループの循環拒否について回帰テストを追加しました。

`pnpm run check:quality` は成功しました。整形、lint、型チェック、既存の React 診断、
28 ファイル・140 テスト、依存関係、アーキテクチャ、ファイル名、ビルドを確認しています。
最新版 React Doctor の `--scope changed` も変更前後で 100/100、指摘なしでした。

追加で実行した最新版の全体診断は 68/100、エラー 1 件・警告 3 件でした。
以下のファイルは本作業で変更しておらず、Git 上の差分もありません。
これらは今回の共通化による回帰ではなく、別途検証が必要な既存コードへの指摘です。

| ファイル                                                       | 指摘                                                   |
| -------------------------------------------------------------- | ------------------------------------------------------ |
| `model/flowchart-editor/use-flowchart-history.ts:26`           | render 中の ref 初期化（エラー）                       |
| `entities/flowchart/model/flowchart-diagram-validation.ts:147` | ループ内の配列検索（警告）                             |
| `ui/mermaid-code-panel.tsx:187`                                | SVG の HTML 挿入（警告。検出だけで脆弱性と断定しない） |
| `ui/studio-shell.tsx:201`                                      | state updater 経由の localStorage 書き込み（警告）     |

`entities/` 以外のパスは `src/pages/studio-page/` からの相対パスです。

## push 対象の検証

リモートの `main` に今回のリファクタリングと分析ツールだけを重ねた作業領域でも、
`pnpm run check:quality` が成功しました（23 ファイル・125 テスト、ビルドを含む）。
手元で作業中の UI 変更は push 対象に含めていないため、上記の作業ツリー全体とはテスト数が異なります。
`@shadcn/lint 0.1.0` は ESLint への登録と設定の読み込みを確認しました。新規ルールは未有効です。
