// Item fields: the columns of a Database, Queue or Revisit, and each
// bookmark's values in them. Kept by Perch per folder; the rows are still
// the folder's real Firefox bookmarks.
import type { CollectionKind } from './collections.svelte';

export type FieldType = 'text' | 'number' | 'select' | 'date' | 'check';

export type Field = {
    id: string;
    name: string;
    type: FieldType;
    options?: string[]; // for 'select'
    locked?: boolean; // a preset's own column (Queue's Done…): can't be removed or retyped
};

export type Values = Record<string, unknown>; // field id → value

export type Table = {
    fields: Field[];
    values: Record<string, Values>; // bookmark id → its values
};

const KEY = 'collectionTables';
const EMPTY: Table = { fields: [], values: {} };

export const tables = $state<Record<string, Table>>({});

export async function loadTables() {
    const stored = await browser.storage.local.get(KEY);
    Object.assign(tables, stored[KEY] ?? {});
}

function save() {
    browser.storage.local.set({ [KEY]: $state.snapshot(tables) });
}

export function tableOf(folderId: string): Table {
    return tables[folderId] ?? EMPTY;
}

// The columns each kind starts with.
const PRESETS: Partial<Record<CollectionKind, Field[]>> = {
    database: [
        { id: 'status', name: 'Status', type: 'select', options: ['Not started', 'In progress', 'Done'] },
        { id: 'notes', name: 'Notes', type: 'text' },
    ],
    queue: [{ id: 'done', name: 'Done', type: 'check', locked: true }],
    revisit: [
        { id: 'every', name: 'Every', type: 'select', options: ['day', 'week', 'month'], locked: true },
        { id: 'last', name: 'Last visited', type: 'date', locked: true },
    ],
};

// Called when a folder becomes a Database, Queue or Revisit. Existing columns
// and values are kept, so turning a Queue into a Database keeps "Done".
export function ensureTable(folderId: string, kind: CollectionKind) {
    const preset = PRESETS[kind];
    if (!preset) return;
    const table = (tables[folderId] ??= { fields: [], values: {} });
    if (kind === 'database') {
        if (!table.fields.length) table.fields.push(...structuredClone(preset));
        // In a Database every column is yours to change.
        for (const f of table.fields) f.locked = false;
    } else {
        for (const f of preset) {
            const have = table.fields.find((x) => x.id === f.id);
            if (have) have.locked = true;
            else table.fields.push(structuredClone(f));
        }
    }
    save();
}

function editable(folderId: string) {
    return (tables[folderId] ??= { fields: [], values: {} });
}

export function setValue(folderId: string, rowId: string, fieldId: string, value: unknown) {
    const table = editable(folderId);
    (table.values[rowId] ??= {})[fieldId] = value;
    save();
}

export function addField(folderId: string, name: string, type: FieldType = 'text') {
    editable(folderId).fields.push({
        id: crypto.randomUUID().slice(0, 8),
        name,
        type,
        options: type === 'select' ? [] : undefined,
    });
    save();
}

function field(folderId: string, fieldId: string) {
    return tables[folderId]?.fields.find((f) => f.id === fieldId);
}

export function renameField(folderId: string, fieldId: string, name: string) {
    const f = field(folderId, fieldId);
    if (f && name) f.name = name;
    save();
}

export function setFieldType(folderId: string, fieldId: string, type: FieldType) {
    const f = field(folderId, fieldId);
    if (!f || f.locked) return;
    f.type = type;
    if (type === 'select') f.options ??= [];
    save();
}

export function setOptions(folderId: string, fieldId: string, options: string[]) {
    const f = field(folderId, fieldId);
    if (f) f.options = options;
    save();
}

export function removeField(folderId: string, fieldId: string) {
    const table = tables[folderId];
    if (!table) return;
    table.fields = table.fields.filter((f) => f.id !== fieldId || f.locked);
    for (const values of Object.values(table.values)) delete values[fieldId];
    save();
}

// ---- Dates (stored as "YYYY-MM-DD", in local time) ----

export function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const EVERY_DAYS: Record<string, number> = { day: 1, week: 7, month: 30 };

// Revisit: the day a page is next due. Never visited means due now.
export function nextVisit(values: Values | undefined): string | null {
    const last = values?.last as string | undefined;
    if (!last) return null;
    const d = new Date(`${last}T00:00:00`);
    d.setDate(d.getDate() + (EVERY_DAYS[(values?.every as string) ?? 'week'] ?? 7));
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function isDue(values: Values | undefined) {
    const next = nextVisit(values);
    return !next || next <= today();
}

// "in 3 days", "today", "5 days ago": short words for a date.
export function relativeDay(date: string | null) {
    if (!date) return 'now';
    const days = Math.round(
        (new Date(`${date}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / 86400000,
    );
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days === -1) return 'yesterday';
    return days > 0 ? `in ${days} days` : `${-days} days ago`;
}
