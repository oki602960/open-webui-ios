<script lang="ts">
	import { onDestroy } from 'svelte';
	import { fade } from 'svelte/transition';
	import { cubicOut, cubicIn } from 'svelte/easing';

	export let show = false;
	export let className = '';
	export let onClose = () => {};

	let dragStartY = 0;
	let dragY = 0;
	let isDragging = false;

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

	const handleTouchStart = (e: TouchEvent) => {
		isDragging = true;
		dragStartY = e.touches[0].clientY;
		dragY = 0;
	};

	const handleTouchMove = (e: TouchEvent) => {
		if (!isDragging) return;
		const deltaY = e.touches[0].clientY - dragStartY;
		if (deltaY > 0) {
			dragY = deltaY * 0.5;
		}
	};

	const handleTouchEnd = () => {
		isDragging = false;
		if (dragY > 80) {
			dragY = 0;
			show = false;
			onClose();
		} else {
			dragY = 0;
		}
	};

	const handleMouseDown = (e: MouseEvent) => {
		isDragging = true;
		dragStartY = e.clientY;
		dragY = 0;
	};

	const handleMouseMove = (e: MouseEvent) => {
		if (!isDragging) return;
		const deltaY = e.clientY - dragStartY;
		if (deltaY > 0) {
			dragY = deltaY * 0.5;
		}
	};

	const handleMouseUp = () => {
		isDragging = false;
		if (dragY > 80) {
			dragY = 0;
			show = false;
			onClose();
		} else {
			dragY = 0;
		}
	};
</script>

<svelte:window on:mousemove={handleMouseMove} on:mouseup={handleMouseUp} />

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
			class="bg-[#f2f1f6] dark:bg-[#1c1c1e] rounded-t-[1.5rem] shadow-2xl w-full overflow-hidden flex flex-col h-[92dvh] touch-none select-none {className}"
			in:slideUp
			out:slideDown
			style={dragY !== 0 ? `transform: translateY(${dragY}px)` : undefined}
			on:mousedown={(e) => e.stopPropagation()}
			on:touchstart={handleTouchStart}
			on:touchmove={handleTouchMove}
			on:touchend={handleTouchEnd}
		>
			<div
				class="flex justify-center pt-2.5 pb-1 flex-shrink-0 cursor-grab active:cursor-grabbing"
				on:mousedown={handleMouseDown}
			>
				<div class="w-9 h-[5px] rounded-full bg-[#d1d1d6] dark:bg-[#48484a]"></div>
			</div>
			<slot />
		</div>
	</div>
{/if}
