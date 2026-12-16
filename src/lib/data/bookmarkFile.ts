// The standard bookmarks file (Netscape HTML) that every browser exports and
// imports: Chrome, Edge, Safari, Firefox, Brave…
type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

function escape(text: string) {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function seconds(ms?: number) {
    return Math.floor((ms ?? Date.now()) / 1000);
}

function render(nodes: BookmarkNode[], depth: number): string {
    const pad = '    '.repeat(depth);
    return nodes
        .map((node) => {
            if (node.url) {
                return `${pad}<DT><A HREF="${escape(node.url)}" ADD_DATE="${seconds(node.dateAdded)}">${escape(node.title)}</A>`;
            }
            if (!node.children) return ''; // a separator
            return [
                `${pad}<DT><H3 ADD_DATE="${seconds(node.dateAdded)}">${escape(node.title)}</H3>`,
                `${pad}<DL><p>`,
                render(node.children, depth + 1),
                `${pad}</DL><p>`,
            ].join('\n');
        })
        .filter(Boolean)
        .join('\n');
}

// All bookmarks, as a file any browser can import.
export async function bookmarksAsHtml() {
    const [root] = await browser.bookmarks.getTree();
    return [
        '<!DOCTYPE NETSCAPE-Bookmark-file-1>',
        '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
        '<TITLE>Bookmarks</TITLE>',
        '<H1>Bookmarks</H1>',
        '<DL><p>',
        render(root?.children ?? [], 1),
        '</DL><p>',
        '',
    ].join('\n');
}

type Entry = { title: string; url?: string; children?: Entry[] };

// Reads a bookmarks file into folders and links.
function parse(html: string): Entry[] {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const readList = (list: Element): Entry[] => {
        const entries: Entry[] = [];
        for (const item of Array.from(list.children)) {
            if (item.tagName !== 'DT') continue;
            const link = item.querySelector(':scope > a');
            const heading = item.querySelector(':scope > h3');
            if (link) {
                const url = link.getAttribute('href') ?? '';
                if (/^(https?|ftp|file):/i.test(url)) entries.push({ title: link.textContent?.trim() || url, url });
            } else if (heading) {
                const inner = item.querySelector(':scope > dl') ?? item.nextElementSibling?.querySelector(':scope > dl');
                entries.push({ title: heading.textContent?.trim() || 'Folder', children: inner ? readList(inner) : [] });
            }
        }
        return entries;
    };
    const top = doc.querySelector('dl');
    return top ? readList(top) : [];
}

// Imports a bookmarks file into a new folder in Other Bookmarks, so nothing
// already there is mixed up. Returns how many bookmarks were created.
export async function importBookmarksHtml(html: string, onProgress?: (count: number) => void) {
    const entries = parse(html);
    if (!entries.length) throw new Error("No bookmarks found in this file.");
    const label = new Date().toLocaleDateString([], { day: 'numeric', month: 'short', year: 'numeric' });
    const folder = await browser.bookmarks.create({ parentId: 'unfiled_____', title: `Imported ${label}` });
    let count = 0;
    const add = async (list: Entry[], parentId: string) => {
        for (const entry of list) {
            if (entry.url) {
                await browser.bookmarks.create({ parentId, title: entry.title, url: entry.url });
                count++;
                if (count % 25 === 0) onProgress?.(count);
            } else {
                const made = await browser.bookmarks.create({ parentId, title: entry.title });
                await add(entry.children ?? [], made.id);
            }
        }
    };
    await add(entries, folder.id);
    return { count, folderTitle: folder.title };
}
