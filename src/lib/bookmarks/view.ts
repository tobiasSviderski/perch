type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

type View = { treeOrder: 'custom' | 'az'; foldersFirst: boolean; hideEmptyFolders: boolean };

const isFolder = (n: BookmarkNode) => !!n.children;

export function viewNodes(nodes: BookmarkNode[], view: View, keep?: Set<string>): BookmarkNode[] {
    let list = view.hideEmptyFolders
        ? nodes.filter((n) => !isFolder(n) || n.children!.length > 0 || keep?.has(n.id))
        : [...nodes];

    if (view.treeOrder === 'az') {
        list.sort((a, b) => a.title.localeCompare(b.title, undefined, { sensitivity: 'base', numeric: true }));
    }
    if (view.foldersFirst) {
        list.sort((a, b) => Number(isFolder(b)) - Number(isFolder(a)));
    }
    return list;
}

export function allFolderIds(nodes: BookmarkNode[]): string[] {
    return nodes.flatMap((n) => (n.children ? [n.id, ...allFolderIds(n.children)] : []));
}

// Filter logic
const fold = (s: string) => s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();

export function filterTree(nodes: BookmarkNode[], query: string): BookmarkNode[] {
    const q = fold(query.trim());
    if (!q) return nodes;
    const out: BookmarkNode[] = [];
    for (const n of nodes) {
        const hit = fold(n.title).includes(q) || fold(n.url ?? '').includes(q);
        if (n.children) {
            const kids = hit ? n.children : filterTree(n.children, query);
            if (hit || kids.length) out.push({ ...n, children: kids });
        } else if (hit) {
            out.push(n);
        }
    }
    return out;
}

// Highligt 
export type Part = { text: string; match: boolean };

export function splitMatch(text: string, query: string): Part[] {
    const q = fold(query.trim());
    if (!q) return [{ text, match: false }];

    const chars = [...text];
    const owner: number[] = [];
    let joined = '';
    chars.forEach((c, i) => {
        const f = fold(c);
        joined += f;
        for (let k = 0; k < f.length; k++) owner.push(i);
    });

    const hit = chars.map(() => false);
    for (let at = joined.indexOf(q); at !== -1; at = joined.indexOf(q, at + q.length)) {
        for (let k = at; k < at + q.length; k++) hit[owner[k]!] = true;
    }

    const parts: Part[] = [];
    chars.forEach((c, i) => {
        const last = parts[parts.length - 1];
        if (last && last.match === hit[i]) last.text += c;
        else parts.push({ text: c, match: !!hit[i] });
    });
    return parts;
}

export function matches(text: string, query: string): boolean {
    return fold(text).includes(fold(query.trim()));
}

export function indexTree(nodes: BookmarkNode[], map = new Map<string, BookmarkNode>()) {
    for (const n of nodes) {
        map.set(n.id, n);
        if (n.children) indexTree(n.children, map);
    }
    return map;
}