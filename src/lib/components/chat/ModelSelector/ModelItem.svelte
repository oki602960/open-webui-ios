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

		<!-- Radio indicator at end (Radix UI RadioItem style) -->
		<div class="w-[18px] h-[18px] shrink-0 flex items-center justify-center rounded-full
			border-[1.5px] transition-colors duration-100
			{value === item.value
				? 'border-gray-900 dark:border-white'
				: 'border-gray-300 dark:border-gray-600'}">
			{#if value === item.value}
				<div class="w-[8px] h-[8px] rounded-full bg-gray-900 dark:bg-white"></div>
			{/if}
		</div>
	</div>
</div>
