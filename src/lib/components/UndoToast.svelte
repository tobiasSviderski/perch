<script lang="ts">
    import { history, undo } from "$lib/bookmarks/history.svelte";
</script>

{#if history.message}
    <div
        role="status"
        class="fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-lg border bg-popover px-4 py-2 text-sm text-popover-foreground shadow-lg"
    >
        <span>{history.message}</span>
        {#if history.undoable}
            <button
                onclick={undo}
                class="font-semibold text-primary hover:underline"
            >
                Undo
            </button>
        {/if}
    </div>
{/if}
