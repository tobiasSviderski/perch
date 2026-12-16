// Every widget Perch knows. Adding one means writing its component and
// adding one WidgetDef here.
import ClockWidget from '$lib/components/widgets/ClockWidget.svelte';
import NotesWidget from '$lib/components/widgets/NotesWidget.svelte';
import TimerWidget from '$lib/components/widgets/TimerWidget.svelte';
import WorldClocksWidget from '$lib/components/widgets/WorldClocksWidget.svelte';
import CalendarWidget from '$lib/components/widgets/CalendarWidget.svelte';
import { setWidgetData } from '$lib/spaces.svelte';
import type { WidgetDef } from './types';

export const WIDGET_LIST: WidgetDef[] = [
    {
        id: 'clock',
        label: 'Clock',
        about: 'The time and date',
        sizes: [
            { w: 2, h: 1, label: 'Wide' },
            { w: 1, h: 1, label: 'Small' },
        ],
        Component: ClockWidget,
        menu: (item) => {
            const h24 = item.data?.h24 !== false;
            return [{ label: h24 ? 'Use 12-hour time' : 'Use 24-hour time', run: () => setWidgetData(item.id, { h24: !h24 }) }];
        },
    },
    {
        id: 'notes',
        label: 'Notes',
        about: 'A note, saved as you type',
        sizes: [
            { w: 2, h: 2, label: 'Medium' },
            { w: 3, h: 2, label: 'Wide' },
            { w: 2, h: 3, label: 'Tall' },
            { w: 3, h: 3, label: 'Large' },
        ],
        Component: NotesWidget,
        menu: (item) => [
            {
                label: 'Clear note',
                run: () => {
                    if (confirm('Clear this note?')) setWidgetData(item.id, { text: '' });
                },
            },
        ],
    },
    {
        id: 'timer',
        label: 'Focus timer',
        about: 'Count down, then a beep',
        sizes: [{ w: 2, h: 1, label: 'Wide' }],
        Component: TimerWidget,
    },
    {
        id: 'worldclocks',
        label: 'World clocks',
        about: 'The time in a few cities',
        sizes: [
            { w: 2, h: 2, label: 'Medium' },
            { w: 2, h: 1, label: 'Wide' },
        ],
        Component: WorldClocksWidget,
    },
    {
        id: 'calendar',
        label: 'Calendar',
        about: 'This month at a glance',
        sizes: [
            { w: 2, h: 2, label: 'Medium' },
            { w: 3, h: 3, label: 'Large' },
        ],
        Component: CalendarWidget,
    },
];

export const WIDGETS: Record<string, WidgetDef> = Object.fromEntries(WIDGET_LIST.map((w) => [w.id, w]));
