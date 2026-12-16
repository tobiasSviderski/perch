import { settings } from '$lib/settings.svelte';

// Opens a link the way Settings → Bookmarks says. Returns false when the
// browser should just follow the link itself (same tab, or a modifier key).
export function openLink(url: string, e?: MouseEvent): boolean {
    if (e && (e.button !== 0 || e.ctrlKey || e.metaKey || e.shiftKey || e.altKey)) return false;
    if (settings.openIn === 'same') {
        if (!e) location.href = url;
        return !e;
    }
    e?.preventDefault();
    browser.tabs.create({ url, active: settings.openIn === 'new' });
    return true;
}
