/** カンバンの読み方と書き方。AI が読む説明の一部。 */
export const kanbanGuide = `## Kanban notes

A .md file with the line \`<!-- sagyoba-mode: kanban -->\` right after its title is a kanban board. To make a board, write a file like this:

    # Release

    <!-- sagyoba-mode: kanban -->

    ## To do

    - [ ] Write the release notes
      More about the card, indented by two spaces.

    ## Done

- Each \`##\` heading is a column, and each top-level list item below it is a card. The indented lines after an item are the note of that card.
- Give each card a first line that no other card on the board has, also not one in a finished column: comments find their card by it. When the same words are needed again, add a number, as in \`Release (2)\`.
- Move a card by moving its lines under another heading. Keep the other cards and their order as they are.
- The page shows only the columns and the cards. Do not put other text in the file: the person does not see it.
- A comment on a card has the first line of the card as \`on\`: \`"on":"Write the release notes"\`. If you change that line, the comment is no longer attached to the card, so put new details in the note instead.`;
