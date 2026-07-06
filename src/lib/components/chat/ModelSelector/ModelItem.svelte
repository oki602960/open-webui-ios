<script lang="ts">
        import { getContext } from 'svelte';
        import Check from '$lib/components/icons/Check.svelte';

        const i18n = getContext('i18n');

        export let selectedModelIdx: number = -1;
        export let item: any = {};
        export let index: number = -1;
        export let value: string = '';

        export let onClick: () => void = () => {};
</script>

<div
        role="option"
        aria-selected={value === item.value}
        class="relative flex w-full items-center py-2 text-sm cursor-default select-none outline-none rounded-2xl text-gray-900 dark:text-white hover:bg-black/[0.04] dark:hover:bg-white/[0.05] transition-all duration-150"
        data-arrow-selected={index === selectedModelIdx}
        data-value={item.value}
        on:click={() => {
                onClick();
        }}
        on:keydown={(e) => { if (e.key === 'Enter' || e.key === ' ') onClick(); }}
        tabindex="0"
>
        <div class="flex-1 line-clamp-1 font-medium text-left text-sm pl-2">
                {item.label}
        </div>

        {#if value === item.value}
                <div class="shrink-0 mr-1">
                        <Check className="w-4 h-4" />
                </div>
        {/if}
</div>
