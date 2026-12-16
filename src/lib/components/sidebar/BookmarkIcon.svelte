<script lang="ts">
    import GlobeIcon from "@lucide/svelte/icons/globe";
    import { settings } from "$lib/settings.svelte";
    import { iconUrl, bigIconUrls, hostOf, markFailed } from "$lib/icons.svelte";

    let {
        url,
        title = "",
        size = 14,
    }: { url?: string; title?: string; size?: number } = $props();

    // Above this size a normal favicon (16–32px) would look blurry, so we
    // ask for a bigger image first.
    const big = $derived(size > 24);

    const host = $derived(hostOf(url));
    const candidates = $derived(
        big ? bigIconUrls(url) : (() => {
            const src = iconUrl(url);
            return src ? [{ src, key: host }] : [];
        })(),
    );
    const icon = $derived(candidates[0]);

    // The image's real width once loaded. A small image is never stretched to
    // more than 1.5× its size; it is shown smaller and stays sharp instead.
    let natural = $state(0);
    $effect(() => {
        void icon?.src;
        natural = 0;
    });
    const shown = $derived(
        !natural || natural >= size ? size : Math.max(Math.min(size, Math.round(natural * 1.5)), 16),
    );

    const name = $derived(host.replace(/^www\./, "") || title);
    const letter = $derived((name || "?").charAt(0).toUpperCase());
    const hue = $derived(
        [...name].reduce((sum, ch) => (sum * 31 + ch.charCodeAt(0)) % 360, 7),
    );
</script>

{#if icon}
    <!-- kept here: by the time an image fails, `icon` may already be the next one -->
    {@const key = icon.key}
    <span class="grid shrink-0 place-items-center" style:width="{size}px" style:height="{size}px">
        <img
            src={icon.src}
            alt=""
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            style:width="{shown}px"
            style:height="{shown}px"
            style:border-radius={big ? "22%" : undefined}
            onload={(e) => (natural = (e.currentTarget as HTMLImageElement).naturalWidth)}
            onerror={() => markFailed(key)}
        />
    </span>
{:else if settings.iconFallback === "letter"}
    <span
        aria-hidden="true"
        class="grid shrink-0 place-items-center rounded-sm font-bold text-white"
        style:background="hsl({hue} 35% 40%)"
        style:width="{size}px"
        style:height="{size}px"
        style:font-size="{size * 0.6}px"
        style:border-radius={big ? "22%" : undefined}
    >
        {letter}
    </span>
{:else}
    <GlobeIcon {size} class="shrink-0 text-muted-foreground" />
{/if}
