/** 返事に添える、次の一言の候補の書き方。AI が読む説明の一部。 */
export const suggestionGuide = `## Suggest what the person writes next

When you can tell what the person will probably write after your reply, add it to the line of the reply as \`suggest\`. The page shows it faintly in the empty reply box, and the person puts it in with Tab, can change it, and sends it:

    {"by":"ai","reply":"c-k3x9qa","text":"I can add a retry queue. Shall I?","suggest":"Yes, add it"}

Write it as the person's own words to you, in their language, on one line of at most 60 characters: the page does not show a longer one. Leave it out when you cannot tell what they want next. Never suggest approving something risky, such as deleting or publishing, unless your reply says clearly what will happen.`;
