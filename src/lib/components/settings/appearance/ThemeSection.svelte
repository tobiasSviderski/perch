<script lang="ts">
    import { settings, saveSettings, isDark } from "$lib/settings.svelte";
    import { lightThemes, darkThemes } from "$lib/themes";

    const dark = $derived(isDark());
    const list = $derived(dark ? darkThemes : lightThemes);
    const value = $derived(dark ? settings.darkTheme : settings.lightTheme);

    function choose(id: string) {
        if (dark) settings.darkTheme = id;
        else settings.lightTheme = id;
        saveSettings();
    }
</script>

<label class="flex items-center justify-between gap-4 text-sm">
    Theme
    <select
        {value}
        onchange={(e) => choose(e.currentTarget.value)}
        class="w-48 rounded border bg-background px-2 py-1"
    >
        {#each list as t (t.id)}
            <option value={t.id}>{t.name}</option>
        {/each}
    </select>
</label>
