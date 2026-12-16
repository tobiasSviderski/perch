// The open windows of the current space, and the launch rule shared by desktop
// icons and (later) taskbar buttons.
import { currentSpace, saveSpaces, type WindowState } from './spaces.svelte';

export function windows(): WindowState[] {
    return currentSpace().windows;
}

export function findWindow(id: string) {
    return windows().find((w) => w.id === id);
}

function topZ() {
    return Math.max(0, ...windows().map((w) => w.z));
}

// The window in front: the highest one that isn't minimised.
export function frontWindow(): WindowState | undefined {
    return windows()
        .filter((w) => w.mode !== 'minimised')
        .sort((a, b) => b.z - a.z)[0];
}

export function isFront(w: WindowState) {
    return frontWindow()?.id === w.id;
}

export function bringToFront(w: WindowState) {
    if (isFront(w)) return;
    w.z = topZ() + 1;
    saveSpaces();
}

function openNew(target: string) {
    const w = Math.min(768, window.innerWidth - 48);
    const h = Math.min(640, Math.round(window.innerHeight * 0.7));
    // Each new window steps down and right a little, so they don't hide each other.
    const step = 28 * (windows().filter((x) => x.mode !== 'minimised').length % 6);
    windows().push({
        id: crypto.randomUUID(),
        target,
        x: Math.max(16, Math.round((window.innerWidth - w) / 2) + step),
        y: Math.max(16, Math.round((window.innerHeight - h) / 2) + step),
        w,
        h,
        z: topZ() + 1,
        mode: 'normal',
    });
    saveSpaces();
}

// Windows being restored from the taskbar, so their animation grows them out
// of their button instead of the usual pop (see motion.ts).
const restoring = new Set<string>();
export function takeRestoring(id: string) {
    return restoring.delete(id);
}

// The launch rule:
//   not open            → open it
//   open but behind     → bring it to the front
//   minimised           → restore it to the front
//   already in front    → minimise it
export function launch(target: string) {
    const w = windows().find((x) => x.target === target);
    if (!w) return openNew(target);
    if (w.mode === 'minimised') {
        restoring.add(w.id);
        w.mode = 'normal';
        w.z = topZ() + 1;
    } else if (isFront(w)) {
        w.mode = 'minimised';
    } else {
        w.z = topZ() + 1;
    }
    saveSpaces();
}

export function closeWindow(id: string) {
    const space = currentSpace();
    space.windows = space.windows.filter((w) => w.id !== id);
    saveSpaces();
}

// Closes windows whose folder no longer exists (deleted outside Perch).
export function closeMissing(exists: (target: string) => boolean) {
    const space = currentSpace();
    const kept = space.windows.filter((w) => exists(w.target));
    if (kept.length !== space.windows.length) {
        space.windows = kept;
        saveSpaces();
    }
}

export function moveWindow(w: WindowState, x: number, y: number) {
    w.x = Math.round(x);
    w.y = Math.round(y);
}

// CSS stacking for a window: its rank among the open windows, kept between
// the desktop (below) and the floating sidebar and menus (z-40 and up).
export function zIndexOf(w: WindowState) {
    const below = windows().filter((x) => x.z < w.z).length;
    return 30 + Math.min(8, below); // z-39 is the taskbar
}

// The desktop area (<main>). Maximised and snapped windows fill it.
export const area = $state({ x: 0, y: 0, w: 0, h: 0 });

export function trackArea(el: HTMLElement) {
    const update = () => {
        const r = el.getBoundingClientRect();
        area.x = r.left;
        area.y = r.top;
        area.w = r.width;
        area.h = r.height;
    };
    const observer = new ResizeObserver(update);
    observer.observe(el);
    update();
    return () => observer.disconnect();
}

const GAP = 8;
// Height kept free at the bottom for the taskbar (shown while any window is open).
export const TASKBAR_H = 56;

// The place a maximised window takes: the desktop minus the taskbar.
export function maxRect() {
    return { x: area.x + GAP, y: area.y + GAP, w: area.w - 2 * GAP, h: area.h - 2 * GAP - TASKBAR_H };
}
export const MIN_W = 360;
export const MIN_H = 240;

// Where a window is drawn: its own place, or the whole desktop when maximised.
export function rectOf(w: WindowState) {
    if (w.mode === 'maximised') return maxRect();
    return { x: w.x, y: w.y, w: w.w, h: w.h };
}

// The place a window would take when snapped to one side.
export function halfOf(side: 'left' | 'right') {
    const w = Math.floor((area.w - 3 * GAP) / 2);
    return {
        x: Math.round(area.x + GAP + (side === 'right' ? w + GAP : 0)),
        y: Math.round(area.y + GAP),
        w,
        h: Math.round(area.h - 2 * GAP - TASKBAR_H),
    };
}

export function minimiseWindow(w: WindowState) {
    w.mode = 'minimised';
    saveSpaces();
}

export function toggleMaximise(w: WindowState) {
    w.mode = w.mode === 'maximised' ? 'normal' : 'maximised';
    w.z = topZ() + 1;
    saveSpaces();
}

// Snap to the left or right half, remembering the size it had before.
export function snapWindow(w: WindowState, side: 'left' | 'right') {
    w.prev ??= { x: w.x, y: w.y, w: w.w, h: w.h };
    Object.assign(w, halfOf(side), { mode: 'normal' });
    saveSpaces();
}

// Dragging a snapped window away gives it back its old size, still under the pointer.
export function unsnap(w: WindowState, pointerX: number) {
    if (!w.prev) return;
    const along = (pointerX - w.x) / w.w;
    w.w = w.prev.w;
    w.h = w.prev.h;
    w.x = Math.round(pointerX - along * w.w);
    w.prev = undefined;
}
