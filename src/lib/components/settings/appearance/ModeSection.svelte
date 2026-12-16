<script lang="ts">
    import { settings, saveSettings, type Mode } from "$lib/settings.svelte";

    const modes: { id: Mode; label: string }[] = [
        { id: "light", label: "Light" },
        { id: "dark", label: "Dark" },
        { id: "system", label: "System" },
    ];

    function setMode(mode: Mode) {
        settings.mode = mode;
        saveSettings();
    }
</script>

<section id="space-y-3">
    <div class="flex items-center justify-between gap-4">
        <span class="text-sm">Mode</span>
        <div class="flex gap-2">
            {#each modes as m (m.id)}
                <button
                    onclick={() => setMode(m.id)}
                    class="rounded border px-3 py-1 text-sm hover:bg-accent"
                    class:bg-accent={settings.mode === m.id}
                >
                    {m.label}
                </button>
            {/each}
        </div>
    </div>
</section>
