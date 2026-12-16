<script lang="ts">
    import SettingsGroup from "./SettingsGroup.svelte";
    import BackgroundSection from "./appearance/BackgroundSection.svelte";
    import ModeSection from "./appearance/ModeSection.svelte";
    import ThemeSection from "./appearance/ThemeSection.svelte";
</script>

<h2 class="mb-6 text-base font-semibold">Appearance</h2>
<div class="space-y-8">
    <SettingsGroup title="Color theme">
        <ModeSection />
        <ThemeSection />
    </SettingsGroup>
    <SettingsGroup title="Desktop background">
        <BackgroundSection />
    </SettingsGroup>
</div>
