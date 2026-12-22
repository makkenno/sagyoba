/** readme.md の画像に写す見本。英語と日本語で、同じ話にする。 */
export type Sample = {
  readonly after: string;
  readonly answer: string;
  readonly before: string;
  readonly board: string;
  readonly boardFile: string;
  readonly commentBox: string;
  readonly commentButton: string;
  readonly diagramFile: string;
  readonly locale: string;
  readonly name: "en" | "ja";
  readonly question: string;
};

const layout = `  %% layout cart 300 40
  %% layout pay 300 190
  %% layout ship 300 360
`;

const english: Sample = {
  after: `flowchart TB
  cart[Review the cart] --> pay[Charge the card]
  pay -->|Paid| ship[Ship the order]
  pay -->|Declined| retry[Email the customer]
${layout}  %% layout retry 40 360
`,
  answer: "Good catch. I added a path that emails the customer.",
  before: `flowchart TB
  cart[Review the cart] --> pay[Charge the card]
  pay -->|Paid| ship[Ship the order]
${layout}`,
  board: `# Release board

<!-- sagyoba-mode: kanban -->

## To do

- [ ] Write the release notes
  Start with what changed for users.
- [ ] Update the pricing page

## In progress

- [ ] Handle declined cards
  See the diagram "Order flow".

## Done

- [x] Send order emails
- [x] Add the cart page
`,
  boardFile: "Release board.md",
  commentBox: "Write a comment",
  commentButton: "Comment",
  diagramFile: "Order flow.mmd",
  locale: "en-US",
  name: "en",
  question: "What happens when the card is declined?",
};

const japanese: Sample = {
  after: `flowchart TB
  cart[カートを確認する] --> pay[カードで支払う]
  pay -->|成功| ship[商品を発送する]
  pay -->|失敗| retry[お客さまにメールする]
${layout}  %% layout retry 40 360
`,
  answer: "お客さまにメールで知らせる流れを足しました。",
  before: `flowchart TB
  cart[カートを確認する] --> pay[カードで支払う]
  pay -->|成功| ship[商品を発送する]
${layout}`,
  board: `# リリースの準備

<!-- sagyoba-mode: kanban -->

## 未着手

- [ ] リリースノートを書く
  使う人にとって変わることから書く。
- [ ] 料金のページを直す

## 作業中

- [ ] カードが使えないときの流れを作る
  図「注文の流れ」を見る。

## 完了

- [x] 注文のメールを送る
- [x] カートのページを作る
`,
  boardFile: "リリースの準備.md",
  commentBox: "コメントを書く",
  commentButton: "コメント",
  diagramFile: "注文の流れ.mmd",
  locale: "ja-JP",
  name: "ja",
  question: "カードが使えなかったら、どうなる？",
};

export const samples: readonly Sample[] = [english, japanese];
