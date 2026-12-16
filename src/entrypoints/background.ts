// Runs all the time, even with no Perch tab open.
//
// Inbox: a bookmark saved straight into "Other Bookmarks" (for example with
// Firefox's star, when that is the folder it offers) is moved into the Inbox,
// if there is one. Bookmarks saved into any other folder are left alone.
const KINDS_KEY = 'collectionKinds';
const OTHER_BOOKMARKS = 'unfiled_____';

export default defineBackground(() => {
  browser.bookmarks.onCreated.addListener(async (id, node) => {
    if (!node.url || node.parentId !== OTHER_BOOKMARKS) return;
    const stored = await browser.storage.local.get([KINDS_KEY, 'settings']);
    // Switched off in Settings › Bookmarks.
    if ((stored.settings as { inboxCatch?: boolean } | undefined)?.inboxCatch === false) return;
    const kinds = (stored[KINDS_KEY] ?? {}) as Record<string, string>;
    const inbox = Object.keys(kinds).find((folderId) => kinds[folderId] === 'inbox');
    if (!inbox) return;
    try {
      await browser.bookmarks.move(id, { parentId: inbox });
    } catch {
      // The inbox folder was deleted: leave the bookmark where it is.
    }
  });
});
