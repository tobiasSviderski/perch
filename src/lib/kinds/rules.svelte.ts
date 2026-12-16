// Smart folders: a rule that picks bookmarks from anywhere. The smart folder
// itself is an empty Firefox folder that anchors it (so it can sit on the
// desktop, open as a window, be saved in a space); the rule lives here.
type BookmarkNode = Browser.bookmarks.BookmarkTreeNode;

export type ConditionType = 'site' | 'title' | 'added' | 'in';
export type Condition = { id: string; type: ConditionType; value: string };
export type Rule = { match: 'all' | 'any'; conditions: Condition[] };

const KEY = 'smartRules';
const EMPTY: Rule = { match: 'all', conditions: [] };

export const CONDITIONS: Record<ConditionType, { label: string; first: string }> = {
    site: { label: 'Site', first: '' },
    title: { label: 'Words in the title', first: '' },
    added: { label: 'Added in the last', first: '30' },
    in: { label: 'Inside folder', first: '' },
};

export const ADDED_WITHIN = [
    { days: '1', label: 'day' },
    { days: '7', label: 'week' },
    { days: '30', label: 'month' },
    { days: '365', label: 'year' },
];

export const rules = $state<Record<string, Rule>>({});

export async function loadRules() {
    const stored = await browser.storage.local.get(KEY);
    Object.assign(rules, stored[KEY] ?? {});
}

function save() {
    browser.storage.local.set({ [KEY]: $state.snapshot(rules) });
}

export function ruleOf(folderId: string): Rule {
    return rules[folderId] ?? EMPTY;
}

function editable(folderId: string) {
    return (rules[folderId] ??= { match: 'all', conditions: [] });
}

// Called when a folder becomes a Smart folder; an existing rule is kept.
export function ensureRule(folderId: string) {
    editable(folderId);
    save();
}

export function setMatch(folderId: string, match: Rule['match']) {
    editable(folderId).match = match;
    save();
}

export function addCondition(folderId: string, type: ConditionType) {
    editable(folderId).conditions.push({ id: crypto.randomUUID().slice(0, 8), type, value: CONDITIONS[type].first });
    save();
}

export function setCondition(folderId: string, conditionId: string, value: string) {
    const c = rules[folderId]?.conditions.find((x) => x.id === conditionId);
    if (c) c.value = value;
    save();
}

export function removeCondition(folderId: string, conditionId: string) {
    const rule = rules[folderId];
    if (rule) rule.conditions = rule.conditions.filter((c) => c.id !== conditionId);
    save();
}

function hostOf(url: string) {
    try {
        return new URL(url).hostname.replace(/^www\./, '').toLowerCase();
    } catch {
        return '';
    }
}

// Lower case and without accents, so "Školá" matches "skola".
function fold(text: string) {
    return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

function check(c: Condition, node: BookmarkNode, ancestors: string[]) {
    const value = c.value.trim();
    switch (c.type) {
        case 'site':
            return hostOf(node.url ?? '').includes(value.toLowerCase().replace(/^www\./, ''));
        case 'title': {
            const title = fold(node.title);
            return fold(value).split(/\s+/).every((word) => title.includes(word));
        }
        case 'added':
            return (node.dateAdded ?? 0) >= Date.now() - Number(value) * 86400000;
        case 'in':
            return ancestors.includes(value);
    }
}

// Every bookmark matching the rule, newest first. Conditions still empty are
// ignored; with none filled in, nothing matches (rather than everything).
export function runRule(rule: Rule, roots: BookmarkNode[], exclude?: string): BookmarkNode[] {
    const active = rule.conditions.filter((c) => c.value.trim() !== '');
    if (!active.length) return [];
    const found: BookmarkNode[] = [];
    const walk = (nodes: BookmarkNode[], ancestors: string[]) => {
        for (const node of nodes) {
            if (node.id === exclude) continue;
            if (node.url) {
                const results = active.map((c) => check(c, node, ancestors));
                if (rule.match === 'all' ? results.every(Boolean) : results.some(Boolean)) found.push(node);
            } else if (node.children) {
                walk(node.children, [...ancestors, node.id]);
            }
        }
    };
    walk(roots, []);
    return found.sort((a, b) => (b.dateAdded ?? 0) - (a.dateAdded ?? 0));
}
