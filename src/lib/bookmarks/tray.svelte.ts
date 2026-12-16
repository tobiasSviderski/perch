// The tray: a place to park bookmarks and folders during a long move. Putting
// something in the tray doesn't move it in Firefox; dragging the tray onto a
// folder later moves everything in it there at once. Kept until the browser
// closes.

const KEY = 'tray';

export const tray = $state({ ids: [] as string[] });

export async function loadTray() {
    try {
        const stored = await browser.storage.session.get(KEY);
        tray.ids = (stored[KEY] as string[] | undefined) ?? [];
    } catch {
        // no session storage: the tray starts empty each time
    }
}

function save() {
    browser.storage.session?.set({ [KEY]: $state.snapshot(tray.ids) }).catch(() => {});
}

export function addToTray(ids: string[]) {
    tray.ids = [...tray.ids, ...ids.filter((id) => !tray.ids.includes(id))];
    save();
}

export function removeFromTray(ids: string[]) {
    tray.ids = tray.ids.filter((id) => !ids.includes(id));
    save();
}

export function emptyTray() {
    tray.ids = [];
    save();
}
