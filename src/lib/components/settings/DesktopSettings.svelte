<script lang="ts">
    import SettingsGroup from "./SettingsGroup.svelte";
    import { settings, saveSettings, type IconSize, type IconStyle } from "$lib/settings.svelte";
    import { regrid } from "$lib/spaces.svelte";

    const sizes: { id: IconSize; label: string }[] = [
        { id: "small", label: "Small" },
        { id: "medium", label: "Medium" },
        { id: "large", label: "Large" },
    ];

    const styles: { id: IconStyle; label: string }[] = [
        { id: "original", label: "Original"},
        { id: "tinted", label: "Tinted"},
        { id: "mono", label: "Monochrome"},
    ];

    function clamp(value: number, min: number, max: number, fallback: number) {
        return Number.isFinite(value) ? Math.min(max, Math.max(min, Math.round(value))) : fallback;
    }

    function setColumns(value: number) {
        const next = clamp(value, 4, 16, settings.gridColumns);
        // Keep every icon on its row and column instead of reflowing them.
        regrid(settings.gridColumns, next);
        settings.gridColumns = next;
        saveSettings();
    }

    function setRows(value: number) {
        settings.gridRows = clamp(value, 2, 12, settings.gridRows);
        saveSettings();
    }
</script>

<h2 class="mb-6 text-base font-semibold">Desktop</h2>
<div class="space-y-8">
    <SettingsGroup title="Grid">
        <label class="flex items-center justify-between gap-4 text-sm">
            Columns
            <input
                type="number"
                min="4"
                max="16"
                value={settings.gridColumns}
                onchange={(e) => setColumns(e.currentTarget.valueAsNumber)}
                class="w-24 rounded border bg-background px-2 py-1"
            />
        </label>
        <label class="flex items-center justify-between gap-4 text-sm">
            Rows
            <input
                type="number"
                min="2"
                max="12"
                value={settings.gridRows}
                onchange={(e) => setRows(e.currentTarget.valueAsNumber)}
                class="w-24 rounded border bg-background px-2 py-1"
            />
        </label>
        <p class="text-xs text-muted-foreground">
            The same grid is used in every space. The rows share the screen's
            height; the desktop only scrolls when it is full.
        </p>
    </SettingsGroup>

    <SettingsGroup title="Icons">
        <div class="flex items-center justify-between gap-4 text-sm">
            Icon size
            <div class="flex rounded-md border p-0.5">
                {#each sizes as s (s.id)}
                    <button
                        onclick={() => {
                            settings.iconSize = s.id;
                            saveSettings();
                        }}
                        class="rounded px-3 py-1 text-sm"
                        class:bg-accent={settings.iconSize === s.id}
                        class:font-medium={settings.iconSize === s.id}
                    >
                        {s.label}
                    </button>
                {/each}
            </div>
        </div>
        <p class="text-xs text-muted-foreground">
            Also used in folder windows. You can change it by right-clicking
            empty desktop space too.
        </p>
        <div class="flex items-center justify-between gap-4 text-sm">
    Icon style
    <div class="flex rounded-md border p-0.5">
        {#each styles as s (s.id)}
            <button
                onclick={() => {
                    settings.iconStyle = s.id;
                    saveSettings();
                }}
                class="rounded px-3 py-1 text-sm"
                class:bg-accent={settings.iconStyle === s.id}
                class:font-medium={settings.iconStyle === s.id}
            >
                {s.label}
            </button>
        {/each}
    </div>
</div>
        <p class="text-xs text-muted-foreground">
            Tinted uses your theme's colour. Used on the desktop and in folder windows.
        </p>
    </SettingsGroup>
</div>
