<script lang="ts">
    // The name under every desktop icon, whatever its kind.
    let { text }: { text: string } = $props();
</script>

<span class="max-w-full truncate rounded bg-background/70 px-1.5 text-xs text-foreground backdrop-blur">
    {text}
</span>
