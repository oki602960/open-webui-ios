<script lang="ts">
	import { onDestroy } from 'svelte';
	import { fade } from 'svelte/transition';
	import { cubicOut, cubicIn } from 'svelte/easing';

	export let show = false;
	export let className = '';
	export let onClose = () => {};

	function slideUp(node: Element, { duration = 320, easing = cubicOut } = {}) {
		return {
			duration,
			easing,
			css: (t: number) => `transform: translateY(${(1 - t) * 100}%)`
		};
	}

	function slideDown(node: Element, { duration = 280, easing = cubicIn } = {}) {
		return {
			duration,
			easing,
			css: (t: number) => `transform: translateY(${(1 - t) * 100}%)`
		};
	}

	const handleKeyDown = (event: KeyboardEvent) => {
		if (event.key === 'Escape') {
			show = false;
			onClose();
		}
	};

	$: if (show) {
		document.body.style.overflow = 'hidden';
		window.addEventListener('keydown', handleKeyDown);
	} else {
		document.body.style.overflow = 'unset';
		window.removeEventListener('keydown', handleKeyDown);
	}

	onDestroy(() => {
		window.removeEventListener('keydown', handleKeyDown);
		document.body.style.overflow = 'unset';
	});
</script>

<!-- svelte-ignore a11y-click-events-have-key-events -->
<!-- svelte-ignore a11y-no-static-element-interactions -->
{#if show}
	<div
		class="fixed inset-0 z-50 flex items-end justify-center bg-black/30 dark:bg-black/60 backdrop-blur-sm"
		transition:fade={{ duration: 250 }}
		on:mousedown={() => {
			show = false;
			onClose();
		}}
	>
		<div
			class="bg-[#f2f1f6] dark:bg-[#1c1c1e] rounded-t-[1.5rem] shadow-2xl w-full overflow-hidden flex flex-col h-[92svh] select-none {className}"
		style="padding-bottom:var(--sab)"
			in:slideUp
			out:slideDown
			on:mousedown={(e) => e.stopPropagation()}
		>
			<slot />
		</div>
	</div>
{/if}
