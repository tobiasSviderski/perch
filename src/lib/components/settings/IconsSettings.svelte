<script lang="ts">
    import SettingsGroup from "./SettingsGroup.svelte";
    import {
        settings,
        saveSettings,
        type IconSource,
        type IconFallback,
    } from "$lib/settings.svelte";
    import { refreshAllIcons, clearSavedIcons } from "$lib/icons.svelte";

    const sources: { id: IconSource; label: string }[] = [
        { id: "site", label: "Each site's own icon" },
        { id: "duckduckgo", label: "DuckDuckGo icon service" },
        { id: "google", label: "Google icon service" },
    ];

    let note = $state("");
    function say(text: string) {
        note = text;
        setTimeout(() => (note = ""), 3000);
    }
</script>

<h2 class="mb-6 text-base font-semibold">Icons</h2>
<div class="space-y-8">
    <SettingsGroup title="Site icons">
        <label class="flex items-center justify-between gap-4 text-sm">
            Show site icons
            <input
                type="checkbox"
                checked={settings.showIcons}
                onchange={(e) => {
                    settings.showIcons = e.currentTarget.checked;
                    saveSettings();
                }}
                class="size-4 accent-primary"
            />
        </label>

        <label class="flex items-center justify-between gap-4 text-sm">
            Get icons from
            <select
                value={settings.iconSource}
                disabled={!settings.showIcons}
                onchange={(e) => {
                    settings.iconSource = e.currentTarget.value as IconSource;
                    saveSettings();
                    clearSavedIcons();
                }}
                class="w-56 rounded border bg-background px-2 py-1 disabled:opacity-50"
            >
                {#each sources as s (s.id)}
                    <option value={s.id}>{s.label}</option>
                {/each}
            </select>
        </label>
        {#if settings.iconSource !== "site"}
            <p class="text-xs text-muted-foreground">
                The service learns which sites you have bookmarked (the site
                names only, not full addresses).
            </p>
        {/if}

        <label class="flex items-center justify-between gap-4 text-sm">
            When a site has no icon
            <select
                value={settings.iconFallback}
                onchange={(e) => {
                    settings.iconFallback = e.currentTarget
                        .value as IconFallback;
                    saveSettings();
                }}
                class="w-56 rounded border bg-background px-2 py-1"
            >
                <option value="globe">Show a globe</option>
                <option value="letter">Show the first letter</option>
            </select>
        </label>
    </SettingsGroup>

    <SettingsGroup title="Maintenance">
        <div class="flex flex-wrap items-center gap-2">
            <button
                onclick={() => {
                    refreshAllIcons();
                    say("Icons will download again.");
                }}
                class="rounded border px-3 py-1 text-sm hover:bg-accent"
            >
                Refresh icons
            </button>
            <button
                onclick={() => {
                    clearSavedIcons();
                    say("Perch will try every site again.");
                }}
                class="rounded border px-3 py-1 text-sm hover:bg-accent"
            >
                Clear saved icons
            </button>
            {#if note}<span class="text-xs text-muted-foreground">
                    {note}
                </span>{/if}
        </div>
        <p class="text-xs text-muted-foreground">
            Firefox keeps the icon images itself. Perch only remembers which
            sites have no icon, so it does not ask them again.
        </p>
    </SettingsGroup>
</div>
