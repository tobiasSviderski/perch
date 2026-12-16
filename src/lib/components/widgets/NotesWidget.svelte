<script lang="ts">
    // A note, saved as you type.
    import { untrack } from "svelte";
    import type { WidgetProps } from "$lib/widgets/types";

    let { item, setData }: WidgetProps = $props();

    let text = $state(untrack(() => String(item.data?.text ?? "")));
    let timer: ReturnType<typeof setTimeout> | undefined;

    function saveSoon() {
        clearTimeout(timer);
        timer = setTimeout(() => setData({ text }), 400);
    }

    function saveNow() {
        clearTimeout(timer);
        setData({ text });
    }
</script>

<textarea
    bind:value={text}
    oninput={saveSoon}
    onblur={saveNow}
    placeholder="Write something…"
    aria-label="Notes"
    class="h-full w-full resize-none bg-transparent text-sm leading-relaxed placeholder:text-muted-foreground focus:outline-none"
></textarea>
