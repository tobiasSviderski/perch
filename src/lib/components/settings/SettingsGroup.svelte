<script lang="ts">
    import type { Snippet } from "svelte";

    let { title, children }: { title: string; children: Snippet } = $props();
</script>

<section class="space-y-2">
    <h3 class="text-sm font-medium">{title}</h3>
    <div class="space-y-4 rounded-lg border p-4">
        {@render children()}
    </div>
</section>
