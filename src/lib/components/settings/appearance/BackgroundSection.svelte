<script lang="ts">
    import { settings, saveSettings } from "$lib/settings.svelte";
    import { backgroundCategories } from "$lib/backgrounds";
    import {
        custom,
        setCustomBackground,
        removeCustomBackground,
    } from "$lib/customBackground.svelte";

    const MAX_MB = 25;
    let message = $state("");

    function useCustom() {
        settings.background = { category: "custom", image: "custom" };
        saveSettings();
    }

    async function pick(event: Event) {
        const input = event.currentTarget as HTMLInputElement;
        const file = input.files?.[0];
        input.value = "";
        if (!file) return;
        if (!file.type.startsWith("image/")) {
            message = "That file is not an image.";
            return;
        }
        if (file.size > MAX_MB * 1024 * 1024) {
            message = `Please choose an image under ${MAX_MB} MB.`;
            return;
        }
        message = "";
        await setCustomBackground(file);
        useCustom();
    }

    async function remove() {
        await removeCustomBackground();
        if (settings.background?.category === "custom") {
            settings.background = null;
            saveSettings();
        }
    }

    let category = $state(settings.background?.category ?? "soft-light");
    const images = $derived(
        backgroundCategories.find((c) => c.id === category)?.images ?? [],
    );

    function choose(imageId: string) {
        settings.background = { category, image: imageId };
        saveSettings();
    }
</script>

<label class="flex items-center justify-between gap-4 text-sm">
    Category
    <select
        value={category}
        onchange={(e) => (category = e.currentTarget.value)}
        class="w-48 rounded border bg-background px-2 py-1"
    >
        {#each backgroundCategories as c (c.id)}
            <option value={c.id}>{c.name}</option>
        {/each}
        <option value="custom">Your Image</option>
    </select>
</label>

{#if category === "custom"}
    <div class="flex items-center gap-3">
        {#if custom.url}
            {@const selected = settings.background?.category === "custom"}
            <button
                role="radio"
                aria-checked={selected}
                onclick={useCustom}
                class="aspect-video w-40 overflow-hidden rounded-md border-2"
                class:border-primary={selected}
                class:border-transparent={!selected}
            >
                <img
                    src={custom.url}
                    alt="Your background"
                    class="size-full object-cover"
                />
            </button>
        {/if}

        <label
            class="cursor-pointer rounded border px-3 py-1 text-sm hover:bg-accent"
        >
            {custom.url ? "Replace image" : "Choose image"}
            <input
                type="file"
                accept="image/*"
                class="hidden"
                onchange={pick}
            />
        </label>

        {#if custom.url}
            <button
                onclick={remove}
                class="rounded border px-3 py-1 text-sm hover:bg-accent"
            >
                Remove
            </button>
        {/if}
    </div>

    {#if message}
        <p class="text-sm text-muted-foreground">{message}</p>
    {/if}
{:else}
    <div
        class="grid grid-cols-3 gap-2"
        role="radiogroup"
        aria-label="Background"
    >
        {#each images as img (img.id)}
            {@const selected =
                settings.background?.category === category &&
                settings.background?.image === img.id}
            <button
                role="radio"
                aria-checked={selected}
                title={img.name}
                onclick={() => choose(img.id)}
                class="aspect-video overflow-hidden rounded-md border-2"
                class:border-primary={selected}
                class:border-transparent={!selected}
            >
                <img
                    src={img.path}
                    alt={img.name}
                    class="size-full object-cover"
                />
            </button>
        {/each}
    </div>
{/if}
