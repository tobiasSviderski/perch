// Window animations: minimise shrinks a window into its taskbar button,
// restore grows it back out, open and close pop. None when the system asks
// for reduced motion.
import { cubicIn, cubicOut } from 'svelte/easing';
import type { TransitionConfig } from 'svelte/transition';
import { findWindow, takeRestoring } from './windows.svelte';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// A count that changed gives a small bump: use with {#key value} … in:bump.
export function bump(_node: Element): TransitionConfig {
    if (calm()) return { duration: 0 };
    return { duration: 280, css: (t) => `transform: scale(${1 + 0.35 * Math.sin(Math.PI * t)});` };
}

// How long a ticked Queue item stays, crossed out, before it moves to Done.
export const FINISH_MS = 450;

// The taskbar button of a window, or the bottom middle of the screen if it
// isn't there (yet).
function buttonCentre(winId: string) {
    const b = document.querySelector(`[data-taskbar-win="${winId}"]`)?.getBoundingClientRect();
    if (b && b.width) return { x: b.left + b.width / 2, y: b.top + b.height / 2, w: b.width };
    return { x: innerWidth / 2, y: innerHeight - 28, w: 160 };
}

export function windowMotion(
    node: HTMLElement,
    { winId }: { winId: string },
    { direction }: { direction: 'in' | 'out' | 'both' },
): TransitionConfig {
    if (calm()) return { duration: 0 };

    const leaving = direction === 'out';
    // Leaving while still in the list means it was minimised, not closed.
    const toTaskbar = leaving
        ? findWindow(winId)?.mode === 'minimised'
        : takeRestoring(winId);

    if (!toTaskbar) {
        // Open and close: a small pop.
        return {
            duration: leaving ? 120 : 160,
            easing: cubicOut,
            css: (t) => `opacity: ${t}; transform: scale(${0.94 + 0.06 * t});`,
        };
    }

    const r = node.getBoundingClientRect();
    const b = buttonCentre(winId);
    // When the window lands, its button gives a small bounce.
    if (leaving) {
        setTimeout(() => {
            document
                .querySelector(`[data-taskbar-win="${winId}"]`)
                ?.animate(
                    [{ transform: 'scale(1)' }, { transform: 'scale(1.12)' }, { transform: 'scale(1)' }],
                    { duration: 220, easing: 'ease-out' },
                );
        }, 250);
    }
    const dx = b.x - (r.left + r.width / 2);
    const dy = b.y - (r.top + r.height / 2);
    const s = Math.max(0.05, b.w / r.width);
    return {
        duration: 260,
        easing: leaving ? cubicIn : cubicOut,
        // t = 1 is the window in place, t = 0 is inside the button.
        css: (t, u) =>
            `transform-origin: center; ` +
            `transform: translate(${dx * u}px, ${dy * u}px) scale(${s + (1 - s) * t}, ${s * 0.5 + (1 - s * 0.5) * t}); ` +
            `opacity: ${Math.min(1, t * 1.6)};`,
    };
}
