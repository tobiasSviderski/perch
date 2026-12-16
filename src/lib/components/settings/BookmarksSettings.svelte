<script lang="ts">
    import SettingsGroup from "./SettingsGroup.svelte";
    import { settings, saveSettings, type OpenIn, type UndoKeep } from "$lib/settings.svelte";
    import { saveHistory } from "$lib/bookmarks/history.svelte";

    const options: { id: OpenIn; label: string }[] = [
        { id: "same", label: "Same tab" },
        { id: "new", label: "New tab" },
        { id: "background", label: "New tab in the background" },
    ];
</script>

<h2 class="mb-6 text-base font-semibold">Bookmarks</h2>
<div class="space-y-8">
    <SettingsGroup title="Opening bookmarks">
        <label class="flex items-center justify-between gap-4 text-sm">
            Open a bookmark in
            <select
                value={settings.openIn}
                onchange={(e) => {
                    settings.openIn = e.currentTarget.value as OpenIn;
                    saveSettings();
                }}
                class="w-56 rounded border bg-background px-2 py-1"
            >
                {#each options as o (o.id)}
                    <option value={o.id}>{o.label}</option>
                {/each}
            </select>
        </label>
        <p class="text-xs text-muted-foreground">
            Ctrl+click and middle-click always open a new tab.
        </p>
    </SettingsGroup>
    <SettingsGroup title="Inbox">
        <label class="flex items-center justify-between gap-4 text-sm">
            Move new bookmarks into the Inbox
            <input
                type="checkbox"
                checked={settings.inboxCatch}
                onchange={(e) => {
                    settings.inboxCatch = e.currentTarget.checked;
                    saveSettings();
                }}
                class="size-4 accent-primary"
            />
        </label>
        <p class="text-xs text-muted-foreground">
            Bookmarks saved straight into Other Bookmarks (for example with the star) move into your Inbox, if
            you have one. Bookmarks saved into any other folder are left alone.
        </p>
    </SettingsGroup>
    <SettingsGroup title="Library">
        <label class="flex items-center justify-between gap-4 text-sm">
            Show collections in the Library
            <input
                type="checkbox"
                checked={settings.collectionsInLibrary}
                onchange={(e) => {
                    settings.collectionsInLibrary = e.currentTarget.checked;
                    saveSettings();
                }}
                class="size-4 accent-primary"
            />
        </label>
        <p class="text-xs text-muted-foreground">
            Collections are real Firefox folders, so they are part of your bookmarks. Turn this off to see
            them only in the Nest. Nothing is moved.
        </p>
    </SettingsGroup>
    <SettingsGroup title="Undo">
        <label class="flex items-center justify-between gap-4 text-sm">
            Keep undo history
            <select
                value={settings.undoKeep}
                onchange={(e) => {
                    settings.undoKeep = e.currentTarget.value as UndoKeep;
                    saveSettings();
                    saveHistory();
                }}
                class="w-56 rounded border bg-background px-2 py-1"
            >
                <option value="session">Until Firefox closes</option>
                <option value="always">Always</option>
            </select>
        </label>
        <p class="text-xs text-muted-foreground">
            Only changes made in Perch can be undone. Press Ctrl+Z or use the
            Undo message.
        </p>
    </SettingsGroup>
</div>
