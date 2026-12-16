// Scrolling while dragging: hold the item near the top or bottom edge of a
// scrolling list and it scrolls, faster the closer to the edge. Firefox
// doesn't scroll with the mouse wheel during a drag, so this is the way to
// reach far-away places.
//
// Call `edgeScroll(e)` from any dragover inside the list. Scrolling stops by
// itself shortly after the drag moves away or ends.

const ZONE = 64; // px from the edge where scrolling starts
const FASTEST = 22; // px per frame right at the edge

let box: HTMLElement | null = null;
let speed = 0;
let lastSeen = 0;
let frame = 0;

function step() {
    // No dragover for a moment: the drag left, dropped or ended.
    if (!box || !speed || performance.now() - lastSeen > 120) {
        frame = 0;
        return;
    }
    box.scrollTop += speed;
    frame = requestAnimationFrame(step);
}

export function edgeScroll(e: DragEvent, selector = '.overflow-y-auto') {
    const el = (e.target as Element | null)?.closest<HTMLElement>(selector);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const fromTop = e.clientY - r.top;
    const fromBottom = r.bottom - e.clientY;
    // Ease in: slow at the zone's start, fast at the edge.
    const pull = (d: number) => Math.round(FASTEST * Math.pow(1 - Math.max(0, d) / ZONE, 2)) || 1;
    speed = fromTop < ZONE ? -pull(fromTop) : fromBottom < ZONE ? pull(fromBottom) : 0;
    box = el;
    lastSeen = performance.now();
    if (speed && !frame) frame = requestAnimationFrame(step);
}
