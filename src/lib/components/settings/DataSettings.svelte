<script lang="ts">
    // Settings › Data: back up and restore Perch, export and import bookmarks
    // (a file every browser understands), and reset Perch.
    import SettingsGroup from "./SettingsGroup.svelte";
    import {
        saveBackupFile,
        readBackup,
        summarise,
        restore,
        reset,
        download,
        today,
        hasCustomBackground,
        type Backup,
        type RestoreChoices,
    } from "$lib/data/backup";
    import { bookmarksAsHtml, importBookmarksHtml } from "$lib/data/bookmarkFile";

    const button = "rounded-md border px-3 py-1.5 text-sm hover:bg-accent disabled:opacity-50";
    const primary = "rounded-md bg-primary px-3 py-1.5 text-sm font-semibold text-primary-foreground disabled:opacity-50";

    // ---- Back up ----

    let withBackground = $state(true);
    let haveBackground = $state(false);
    hasCustomBackground().then((has) => (haveBackground = has));
    let backupNote = $state("");

    async function backUp() {
        await saveBackupFile(withBackground && haveBackground);
        backupNote = "Saved to your Downloads folder.";
    }

    // ---- Restore ----

    let backupInput = $state<HTMLInputElement | null>(null);
    let loaded = $state<Backup | null>(null);
    let loadedName = $state("");
    let restoreError = $state("");
    let restoreNote = $state("");
    let choices = $state<RestoreChoices>({ spaces: "add", collections: true, settings: false, background: false });
    const summary = $derived(loaded ? summarise(loaded) : null);

    async function pickBackup(e: Event) {
        const file = (e.currentTarget as HTMLInputElement).files?.[0];
        restoreError = restoreNote = "";
        loaded = null;
        if (!file) return;
        try {
            loaded = readBackup(await file.text());
            loadedName = file.name;
            choices.background = !!loaded.background;
        } catch (err) {
            restoreError = (err as Error).message;
        }
    }

    async function doRestore() {
        if (!loaded) return;
        try {
            const { missing } = await restore(loaded, choices);
            restoreNote =
                (missing
                    ? `Restored. ${missing} bookmark${missing === 1 ? "" : "s"} or folder${missing === 1 ? "" : "s"} from the backup aren't in this Firefox and show as missing. `
                    : "Restored. ") + "Reloading…";
            setTimeout(() => location.reload(), missing ? 3500 : 1200);
        } catch (err) {
            restoreError = `Couldn't restore: ${(err as Error).message}`;
        }
    }

    // ---- Bookmarks ----

    let htmlInput = $state<HTMLInputElement | null>(null);
    let bookmarkNote = $state("");
    let importing = $state(false);

    async function exportBookmarks() {
        download(`bookmarks-${today()}.html`, await bookmarksAsHtml(), "text/html");
        bookmarkNote = "Saved to your Downloads folder. Any browser can import this file.";
    }

    async function pickHtml(e: Event) {
        const input = e.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        importing = true;
        bookmarkNote = "Importing…";
        try {
            const { count, folderTitle } = await importBookmarksHtml(await file.text(), (n) => (bookmarkNote = `Importing… ${n}`));
            bookmarkNote = `Imported ${count} bookmarks into "${folderTitle}" in Other Bookmarks.`;
        } catch (err) {
            bookmarkNote = (err as Error).message;
        } finally {
            importing = false;
        }
    }

    // ---- Reset ----

    async function doReset(scope: "settings" | "all") {
        const what =
            scope === "settings"
                ? "Reset Perch's settings (theme, background choice, grid, icons…) to how they were at first?"
                : "Reset everything Perch keeps: spaces, desktops, collections, widgets, looks and settings? Your Firefox bookmarks stay as they are.";
        if (!confirm(`${what}\n\nA backup file is saved to Downloads first.`)) return;
        await saveBackupFile(true);
        await reset(scope);
        setTimeout(() => location.reload(), 600);
    }
</script>

<h2 class="mb-6 text-base font-semibold">Data</h2>
<div class="space-y-8">
    <SettingsGroup title="Back up Perch">
        <p class="text-sm text-muted-foreground">
            One file with your spaces, Nest, desktops, collections (with their columns, values and rules), widgets,
            folder looks and settings. Your bookmarks themselves stay in Firefox and its sync.
        </p>
        {#if haveBackground}
            <label class="flex items-center gap-2 text-sm">
                <input type="checkbox" bind:checked={withBackground} class="size-4 accent-primary" />
                Include your own background image
            </label>
        {/if}
        <div class="flex items-center gap-3">
            <button onclick={backUp} class={primary}>Save backup file</button>
            {#if backupNote}<span class="text-xs text-muted-foreground">{backupNote}</span>{/if}
        </div>
    </SettingsGroup>

    <SettingsGroup title="Restore Perch">
        <p class="text-sm text-muted-foreground">
            Works on another computer too: Perch finds the same bookmarks by their address and folders by their path.
        </p>
        <input bind:this={backupInput} type="file" accept=".json,application/json" onchange={pickBackup} class="hidden" />
        <button onclick={() => backupInput?.click()} class={button}>Choose a backup file…</button>

        {#if restoreError}<p class="text-sm text-destructive">{restoreError}</p>{/if}

        {#if loaded && summary}
            <div class="space-y-3 rounded-md bg-muted/40 p-3 text-sm">
                <p>
                    <b>{loadedName}</b>, saved {summary.exported.toLocaleString()}:
                    {summary.spaces.length} space{summary.spaces.length === 1 ? "" : "s"} ({summary.spaces.join(", ")}),
                    {summary.saved} saved items, {summary.collections} collections, {summary.widgets} widgets.
                </p>
                <label class="flex items-center justify-between gap-4">
                    Spaces
                    <select bind:value={choices.spaces} class="w-56 rounded border bg-background px-2 py-1">
                        <option value="add">Add next to mine</option>
                        <option value="replace">Replace mine</option>
                        <option value="skip">Don't restore</option>
                    </select>
                </label>
                <label class="flex items-center gap-2">
                    <input type="checkbox" bind:checked={choices.collections} class="size-4 accent-primary" />
                    Collections, their columns and rules, folder looks
                </label>
                <label class="flex items-center gap-2" class:opacity-50={!summary.settings}>
                    <input type="checkbox" bind:checked={choices.settings} disabled={!summary.settings} class="size-4 accent-primary" />
                    Settings (replaces your current ones)
                </label>
                <label class="flex items-center gap-2" class:opacity-50={!summary.background}>
                    <input type="checkbox" bind:checked={choices.background} disabled={!summary.background} class="size-4 accent-primary" />
                    Background image
                </label>
                <div class="flex items-center gap-3">
                    <button onclick={doRestore} class={primary}>Restore</button>
                    {#if restoreNote}<span class="text-xs text-muted-foreground">{restoreNote}</span>{/if}
                </div>
            </div>
        {/if}
    </SettingsGroup>

    <SettingsGroup title="Bookmarks">
        <p class="text-sm text-muted-foreground">
            The standard bookmarks file: Chrome, Edge, Safari, Brave and Firefox all export and import it.
        </p>
        <input bind:this={htmlInput} type="file" accept=".html,.htm,text/html" onchange={pickHtml} class="hidden" />
        <div class="flex flex-wrap gap-2">
            <button onclick={exportBookmarks} class={button}>Save all bookmarks as a file</button>
            <button onclick={() => htmlInput?.click()} disabled={importing} class={button}>Import a bookmarks file…</button>
        </div>
        {#if bookmarkNote}<p class="text-xs text-muted-foreground">{bookmarkNote}</p>{/if}
        <p class="text-xs text-muted-foreground">Imported bookmarks go into a new folder in Other Bookmarks, so nothing you have is mixed up.</p>
    </SettingsGroup>

    <SettingsGroup title="Reset">
        <p class="text-sm text-muted-foreground">
            Puts Perch back as it was when first installed. Your Firefox bookmarks are never touched, and a backup
            file is saved to Downloads first.
        </p>
        <div class="flex flex-wrap gap-2">
            <button onclick={() => doReset("settings")} class={button}>Reset settings only</button>
            <button
                onclick={() => doReset("all")}
                class="rounded-md border border-destructive/50 px-3 py-1.5 text-sm text-destructive hover:bg-destructive/10"
            >
                Reset everything in Perch…
            </button>
        </div>
    </SettingsGroup>
</div>
