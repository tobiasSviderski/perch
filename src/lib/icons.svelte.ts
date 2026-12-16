import { SvelteMap, SvelteSet } from 'svelte/reactivity';
import { settings } from '$lib/settings.svelte';

const KEY = 'icons';

export const failed = new SvelteSet<string>();
export const refreshed = new SvelteMap<string, number>();

export function hostOf(url: string | undefined) {
    try {
        const u = new URL(url ?? '');
        return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname : '';
    } catch {
        return '';
    }
}

export function iconUrl(url: string | undefined): string | null {
    const host = hostOf(url);
    if (!settings.showIcons || !host || failed.has(host)) return null;
    const stamp = refreshed.get(host) ?? refreshed.get('*');
    const v = stamp ? `v=${stamp}` : '';
    switch (settings.iconSource) {
        case 'duckduckgo':
            return `https://icons.duckduckgo.com/ip3/${host}.ico${v ? `?${v}` : ''}`;
        case 'google':
            return `https://www.google.com/s2/favicons?domain=${host}&sz=32${v ? `&${v}` : ''}`;
        default:
            return `${new URL(url!).origin}/favicon.ico${v ? `?${v}` : ''}`;
    }
}

// Icons for large places (the desktop, folder windows). Several addresses are
// tried in order, best first; each one that fails is remembered and skipped.
// `key` is what gets remembered: "<kind>|<host>", or just the host for the
// last, small icon (so older saved failures still count).
export function bigIconUrls(url: string | undefined): { src: string; key: string }[] {
    const host = hostOf(url);
    if (!settings.showIcons || !host) return [];
    const stamp = refreshed.get(host) ?? refreshed.get('*');
    const v = stamp ? `v=${stamp}` : '';
    const add = (src: string) => (v ? `${src}${src.includes('?') ? '&' : '?'}${v}` : src);
    const list: { src: string; key: string }[] = [];
    switch (settings.iconSource) {
        case 'google':
            // The service sends the largest icon it has, up to this size.
            list.push({ src: add(`https://www.google.com/s2/favicons?domain=${host}&sz=128`), key: `g128|${host}` });
            break;
        case 'site':
            // The 180px icon most sites make for phones' home screens.
            list.push({ src: add(`${new URL(url!).origin}/apple-touch-icon.png`), key: `touch|${host}` });
            break;
    }
    const small = iconUrl(url);
    if (small) list.push({ src: small, key: host });
    return list.filter((c) => !failed.has(c.key));
}

export async function loadIcons() {
    const stored = await browser.storage.local.get(KEY);
    const saved = stored[KEY] as { failed?: string[]; refreshed?: Record<string, number> } | undefined;
    for (const host of saved?.failed ?? []) failed.add(host);
    for (const [host, stamp] of Object.entries(saved?.refreshed ?? {})) refreshed.set(host, stamp);
}

function save() {
    browser.storage.local.set({ [KEY]: { failed: [...failed], refreshed: Object.fromEntries(refreshed) } });
}

export function markFailed(host: string) {
    if (!host || failed.has(host)) return;
    failed.add(host);
    save();
}

export function refreshIcon(url: string | undefined) {
    const host = hostOf(url);
    if (!host) return;
    for (const key of [...failed]) {
        if (key === host || key.endsWith(`|${host}`)) failed.delete(key);
    }
    refreshed.set(host, Date.now());
    save();
}

export function refreshAllIcons() {
    failed.clear();
    refreshed.clear();
    refreshed.set('*', Date.now());
    save();
}

export function clearSavedIcons() {
    failed.clear();
    refreshed.clear();
    save();
} 