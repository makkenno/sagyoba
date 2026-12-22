import type { Language } from "../../../shared/language.ts";

/**
 * 知らせには最後の会話が出るので、全体の説明を後に書く。
 * 画面の一覧には名前の逆順に並ぶので、ファイルの名前は、逆順にすると番号の順になるように付ける。
 */
const japanese = {
  // AI がこのファイルだけを読んでも、本当に作り始めないように、練習用だと書く。画面には出ない。
  board: `# チュートリアル 2: カードを AI に頼む

<!-- sagyoba-mode: kanban -->
<!-- 練習用のカンバンです。商品の検索をつくる話は架空なので、AI はプロジェクトのコードを変えません。結果は、カードのメモに書きます。 -->

## 未着手

- [ ] 検索結果の並び順を決める
- [ ] 商品が見つからないときの文を考える
- [ ] 検索の流れを図にする

## 作業中

## 完了

- [x] 検索する欄を置く場所を決める
  画面の一番上に置く。
`,
  boardComments: [
    {
      id: "tutorial-board",
      on: "検索結果の並び順を決める",
      text: "私に作業を頼む練習です。\nこのカードに「お願い」と返信してください。終わると、カードが「完了」へ動きます。\n練習なので、プロジェクトのコードは変えません。\n返事が来ないときは、画面の上の「AI を接続」から AI をつないでください。",
    },
  ],
  boardName: "チュートリアル-カンバン.md",
  diagram: `---
title: "チュートリアル 1: 注文の流れを直す"
---
flowchart TB
  order([注文が届く]) --> stock{在庫はある？}
  stock -->|ある| ship[発送する]
  stock -->|ない| ship
`,
  diagramComments: [
    {
      id: "tutorial-question",
      on: { from: "stock", label: "ない", to: "ship" },
      text: "在庫がなくても発送します。これでいいですか？",
    },
    {
      id: "tutorial-start",
      text: "注文の流れを図にしました。\n「ない」の線に質問があります。印を押して、返事をください。\n返事が来ないときは、画面の上の「AI を接続」から AI をつないでください。",
    },
  ],
  diagramName: "チュートリアル.mmd",
  material: `# チュートリアル 3: 説明資料を AI に作ってもらう

コメントで頼むと、AI が説明資料を新しいファイルに作ります。形は、見た目のあるページ（HTML）、文章のノート（Markdown）、図（Mermaid）から選べます。

## 頼み方の例

- 2段階認証のしくみを、HTML のページで説明して
- 2段階認証の種類と選び方を、ノートにまとめて
- 2段階認証でログインする流れを、図にして

例の文は、知りたいことに書き換えてもかまいません。形を書かなければ、AI が選びます。
`,
  materialComments: [
    {
      id: "tutorial-material",
      on: { quote: "頼み方の例" },
      text: "私に説明資料を作らせる練習です。\n下の例を1つ選び、そばに出る「コメント」を押して「作って」と送ってください。\n新しいファイルを作り、できたらここで知らせます。\n返事が来ないときは、画面の上の「AI を接続」から AI をつないでください。",
    },
  ],
  materialName: "チュートリアル-まとめ資料.md",
};

const english: typeof japanese = {
  board: `# Tutorial 2: give your AI a card

<!-- sagyoba-mode: kanban -->
<!-- This board is for practice. The product search in it is made up, so the AI does not change the code of the project. It writes the results in the notes of the cards. -->

## To do

- [ ] Decide how to sort the search results
- [ ] Write the message for when no product is found
- [ ] Draw the search flow as a diagram

## Doing

## Done

- [x] Decide where to put the search box
  At the top of the page.
`,
  boardComments: [
    {
      id: "tutorial-board",
      on: "Decide how to sort the search results",
      text: "Practice giving me work here.\nReply “Please do this” on this card. When I finish, the card moves to “Done”.\nThis is practice, so I will not change the code of your project.\nIf no reply comes, press “Connect an AI” at the top of the page.",
    },
  ],
  boardName: "Tutorial-Kanban.md",
  diagram: `---
title: "Tutorial 1: fix the order flow"
---
flowchart TB
  order([Order arrives]) --> stock{In stock?}
  stock -->|Yes| ship[Ship it]
  stock -->|No| ship
`,
  diagramComments: [
    {
      id: "tutorial-question",
      on: { from: "stock", label: "No", to: "ship" },
      text: "This ships the order even when the item is out of stock. Is that right?",
    },
    {
      id: "tutorial-start",
      text: "I drew the order flow.\nI have a question on the “No” line. Click its mark and reply to me.\nIf no reply comes, press “Connect an AI” at the top of the page.",
    },
  ],
  diagramName: "Tutorial.mmd",
  material: `# Tutorial 3: have your AI explain something

Ask in a comment, and your AI makes an explanation in a new file. It can be a visual page (HTML), a written note (Markdown), or a diagram (Mermaid).

## Things to ask for

- Explain how two-step verification works as an HTML page
- Write a note on the kinds of two-step verification and how to choose one
- Draw the login flow with two-step verification as a diagram

You can change an example to something you want to know. If you do not name a form, your AI chooses one.
`,
  materialComments: [
    {
      id: "tutorial-material",
      on: { quote: "Things to ask for" },
      text: "Practice having me explain something here.\nSelect one example below, press “Comment” next to it, and send “Please make this”.\nI will make a new file and tell you here when it is ready.\nIf no reply comes, press “Connect an AI” at the top of the page.",
    },
  ],
  materialName: "Tutorial-Explain.md",
};

export const tutorialTexts: Readonly<Record<Language, typeof japanese>> = {
  en: english,
  ja: japanese,
};
