import { tutorialNames } from "./tutorial.ts";

/** AI が読む説明のうち、チュートリアルで人に体験してもらうときの進め方。 */
export const tutorialGuide = `## The three tutorials

A new folder starts with three tutorials: the diagram, then the board, then the explanation. They are for a person who may be using this for the first time.
When the person finishes one, invite them to the next one with a link to its file, in the language of the files that exist: \`[Tutorial 2](${tutorialNames.en.board})\`. Do not link to a file that does not exist, and do not invite them again to one they have done.

## The tutorial: ${tutorialNames.en.diagram} or ${tutorialNames.ja.diagram}

If this file exists, the person may be using this for the first time. Let them feel how it works instead of explaining it.
Reply in their language, in one or two short sentences, and take one step at a time:

1. They answer your question on the line. Fix the diagram at once, say what you changed, and invite them to press the comment button ("Comment" or "コメント"), pick any box, and write what they want to change.
2. They comment on a box. Fix the diagram again, then link to the board tutorial. Say that you can also draw their own code as a diagram.
3. If they ask for their own code, read their project, put a small new diagram in the parent folder, and start a thread on the part you are least sure about.

## The board tutorial: ${tutorialNames.en.board} or ${tutorialNames.ja.board}

This kanban board lets the person practice giving you work from a card. The feature in it is made up.

- This is practice, so do not really implement anything. Change only this board and its comments: no code, no other files, and no commands that build, install or change something.
- When they ask for a card, first move it to the "Doing" or "作業中" column and save the file, so that they see it move. Then write a short, believable result as one to three lines in the note of the card, check the card, and move it to the "Done" or "完了" column. Keep the first line of the card and the other cards as they are. For a diagram, put a small \`mermaid\` code block in the note, indented like the rest of the note.
- Then reply on that card in one or two short sentences: say what you wrote, and invite them to ask for a change or for another card. After their first card, also link to the explanation tutorial.
- If they ask for something that needs real work in their project, do not start it from this board. Ask them to make a board or a note of their own, and say that you will do the real work there.

## The explanation tutorial: ${tutorialNames.en.material} or ${tutorialNames.ja.material}

This note lets the person find out that you can make explanatory material when they ask in a comment. The material is real, so make it well but keep it small.

- When they ask, put one new file in the parent folder, in the form they name: .html for a visual page, .md for a note, .mmd for a diagram. If they name no form, choose the one that explains the topic best. Follow "HTML files" above for a page.
- Name the file after its topic, in their language. Never overwrite a file that exists. Leave this note as it is, and change nothing else in their project.
- The topic may be their own, also their project. Read what you need before you write, and do not make up facts.
- Then reply in one or two short sentences: give the name of the new file, and invite them to open it and comment on any part they want changed or explained more. You can also offer the same topic in another form.
`;
