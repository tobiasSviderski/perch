<script lang="ts">
    // Settings › Shortcuts: every key and mouse shortcut in one list.
    import SettingsGroup from "./SettingsGroup.svelte";

    type Row = { keys: string[]; what: string };

    const groups: { title: string; rows: Row[] }[] = [
        {
            title: "Everywhere",
            rows: [
                { keys: ["Ctrl", "B"], what: "Show or hide the sidebar" },
                { keys: ["Alt", "1–9"], what: "Switch to that space" },
                { keys: ["Ctrl", "Z"], what: "Undo" },
                { keys: ["?"], what: "Show this list" },
                { keys: ["Esc"], what: "Close the front window, clear the selection, or close the sidebar" },
            ],
        },
        {
            title: "Bookmarks",
            rows: [
                { keys: ["Ctrl", "click"], what: "Open in a new tab" },
                { keys: ["Middle-click"], what: "Open in a new tab" },
                { keys: ["Drag", "onto a folder"], what: "Move it into the folder" },
                { keys: ["Drag", "to a row edge"], what: "Place it before or after that row" },
            ],
        },
        {
            title: "Desktop",
            rows: [
                { keys: ["Ctrl", "click"], what: "Add to or take from the selection" },
                { keys: ["Shift", "click"], what: "Add to the selection" },
                { keys: ["Drag", "on empty space"], what: "Select with a box" },
                { keys: ["Drag", "onto an icon"], what: "Swap places with it" },
            ],
        },
        {
            title: "Windows",
            rows: [
                { keys: ["Double-click", "title bar"], what: "Maximise or restore" },
                { keys: ["Drag", "to the top edge"], what: "Maximise" },
                { keys: ["Drag", "to a side edge"], what: "Fill that half" },
                { keys: ["Click", "taskbar button"], what: "Bring to front, or minimise if already in front" },
            ],
        },
    ];
</script>

<h2 class="mb-6 text-base font-semibold">Shortcuts</h2>
<div class="space-y-8">
    {#each groups as g (g.title)}
        <SettingsGroup title={g.title}>
            <dl class="space-y-2 text-sm">
                {#each g.rows as r (r.what + r.keys.join())}
                    <div class="flex items-center justify-between gap-4">
                        <dt class="text-muted-foreground">{r.what}</dt>
                        <dd class="flex shrink-0 items-center gap-1">
                            {#each r.keys as k, i (i)}
                                {#if i > 0}<span class="text-xs text-muted-foreground">+</span>{/if}
                                <kbd class="rounded border bg-muted px-1.5 py-0.5 font-sans text-xs">{k}</kbd>
                            {/each}
                        </dd>
                    </div>
                {/each}
            </dl>
        </SettingsGroup>
    {/each}
</div>
