<script lang="ts">
	import { getContext } from 'svelte';

	const i18n = getContext('i18n');

	export let selectedModelIdx: number = -1;
	export let item: any = {};
	export let index: number = -1;
	export let value: string = '';

	export let onClick: () => void = () => {};
</script>

<!-- svelte-ignore a11y-no-static-element-interactions -->
<div
	role="option"
	aria-selected={value === item.value}
	class="relative flex w-full items-center px-2 py-2 text-sm cursor-default select-none outline-none rounded-2xl text-gray-900 dark:text-white hover:bg-black/[0.05] dark:hover:bg-white/[0.07] transition-colors duration-100 group/item"
	data-arrow-selected={index === selectedModelIdx}
	data-value={item.value}
	on:click={() => {
		onClick();
	}}
	on:keydown={(e) => {
		if (e.key === 'Enter' || e.key === ' ') onClick();
	}}
	tabindex="0"
>
	<div class="flex flex-1 items-center gap-2 min-w-0 px-1">
		<div class="flex-1 line-clamp-1 font-medium text-left text-sm">
			{item.label}
		</div>

		{#if value === item.value}
			<svg class="w-5 h-5 shrink-0 text-gray-900 dark:text-white" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg">
				<path d="M18.063 5.674a1 1 0 0 1 .263 1.39l-7.5 11a1 1 0 0 1-1.533.143l-4.5-4.5a1 1 0 1 1 1.414-1.414l3.647 3.647 6.82-10.003a1 1 0 0 1 1.39-.263Z" fill="currentColor"/>
			</svg>
		{:else}
			<div class="w-5 h-5 shrink-0"></div>
		{/if}
	</div>
</div>
