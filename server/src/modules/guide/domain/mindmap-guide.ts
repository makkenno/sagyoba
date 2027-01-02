/** マインドマップの書き方。AI が読む説明の一部。 */
export const mindmapGuide = `## Mind maps

A mind map is a .mmd file that starts with \`mindmap\`. The indent says which branch an item belongs to:

    mindmap
      Cafe
        Menu
          Yuzu tea
          Sakura latte
        Shop

- Write exactly one center, the item with the smallest indent. Every other item goes under it. An empty item cannot be read.
- Put the text in \`["…"]\` when it contains brackets, quotes, or other symbols: \`["Menu (spring)"]\`. Write a line break as \`<br/>\`.
- The page places the branches by itself, so do not write \`%% layout\` lines. Shapes, icons, and classes stay in the file, but the page does not draw them.
- In a comment, the name of a branch is \`parent/text\`, such as \`Menu/Yuzu tea\`. The name of the center is its text. When the same name appears again, it is \`parent/text:2\`.
- Keep the text of a branch when you can. A comment loses its branch when the text changes, or when the parent changes and several branches have the same text.
- HTML tags and Markdown marks such as \`**\` in a branch are not shown as formatting, and can be lost when the person edits the file on the page.`;
