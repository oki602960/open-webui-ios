<script lang="ts">
	import { getContext, tick } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { config } from '$lib/stores';
	import { getBackendConfig } from '$lib/apis';

	import Drawer from '../common/Drawer.svelte';

	import General from './Settings/General.svelte';
	import Connections from './Settings/Connections.svelte';
	import Models from './Settings/Models.svelte';
	import Integrations from './Settings/Integrations.svelte';
	import WebSearch from './Settings/WebSearch.svelte';
	import CodeExecution from './Settings/CodeExecution.svelte';
	import Users from './Users.svelte';
	import Functions from './Functions.svelte';

	import GeneralSettingsIcon from '../icons/GeneralSettingsIcon.svelte';
	import UserGroup from '../icons/UserGroup.svelte';
	import Cube from '../icons/Cube.svelte';
	import Link from '../icons/Link.svelte';
	import WrenchAlt from '../icons/WrenchAlt.svelte';
	import GlobeAlt from '../icons/GlobeAlt.svelte';
	import CodeBracket from '../icons/CodeBracket.svelte';
	import Bolt from '../icons/Bolt.svelte';

	const i18n = getContext('i18n');

	export let show = false;

	let selectedTab: string | null = null;

	type Section = {
		id: string;
		title: string;
		icon: any;
	};

	const sections: Section[] = [
		{ id: 'general', title: $i18n.t('General'), icon: GeneralSettingsIcon },
		{ id: 'connections', title: $i18n.t('Connections'), icon: Link },
		{ id: 'models', title: $i18n.t('Models'), icon: Cube },
		{ id: 'integrations', title: $i18n.t('Integrations'), icon: WrenchAlt },
		{ id: 'web', title: $i18n.t('Web Search'), icon: GlobeAlt },
		{ id: 'code-execution', title: $i18n.t('Code Execution'), icon: CodeBracket },
		{ id: 'users', title: $i18n.t('Users'), icon: UserGroup },
		{ id: 'functions', title: $i18n.t('Functions'), icon: Bolt }
	];

	$: activeTitle = sections.find((s) => s.id === selectedTab)?.title ?? $i18n.t('Admin Panel');

	const Chevron = () => `
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-[18px] h-[18px] text-[#c7c7cc] dark:text-[#48484a] flex-shrink-0">
			<path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clip-rule="evenodd" />
		</svg>
	`;

	const handleClose = () => {
		selectedTab = null;
		show = false;
	};

	const onSaved = async () => {
		toast.success($i18n.t('Settings saved successfully!'));

		await tick();
		await config.set(await getBackendConfig());
	};

	$: if (!show) {
		selectedTab = null;
	}
</script>

<Drawer bind:show onClose={handleClose}>
	<div class="font-inter flex flex-col flex-1 overflow-hidden">
		<!-- Mobile Header -->
		<div class="flex items-center justify-between px-4 pt-2 pb-0 relative flex-shrink-0">
			{#if selectedTab}
				<button
					type="button"
					aria-label="Back"
					on:click={() => {
						selectedTab = null;
					}}
					class="outline-none w-[34px] h-[34px] flex items-center justify-center bg-white dark:bg-[#3a3a3c] rounded-full shadow-md flex-shrink-0"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						viewBox="0 0 24 24"
						fill="currentColor"
						class="w-4 h-4 text-black dark:text-gray-300"
					>
						<path
							d="M15.707 4.293a1 1 0 0 1 0 1.414L9.414 12l6.293 6.293a1 1 0 0 1-1.414 1.414l-7-7a1 1 0 0 1 0-1.414l7-7a1 1 0 0 1 1.414 0Z"
						/>
					</svg>
				</button>
				<span
					class="absolute left-1/2 -translate-x-1/2 text-[15px] font-semibold text-gray-900 dark:text-white pointer-events-none"
					>{activeTitle}</span
				>
			{:else}
				<span
					class="absolute left-1/2 -translate-x-1/2 text-[15px] font-semibold text-gray-900 dark:text-white pointer-events-none"
					>{$i18n.t('Admin Panel')}</span
				>
				<div class="w-[34px]"></div>
			{/if}
			<button
				type="button"
				aria-label="Close"
				class="outline-none w-[34px] h-[34px] flex items-center justify-center bg-white dark:bg-[#3a3a3c] rounded-full shadow-md"
				on:click={handleClose}
			>
				<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4 text-black dark:text-gray-400"><path d="M5.63603 5.63603C6.02656 5.24551 6.65972 5.24551 7.05025 5.63603L12 10.5858L16.9497 5.63603C17.3403 5.24551 17.9734 5.24551 18.364 5.63603C18.7545 6.02656 18.7545 6.65972 18.364 7.05025L13.4142 12L18.364 16.9497C18.7545 17.3403 18.7545 17.9734 18.364 18.364C17.9734 18.7545 17.3403 18.7545 16.9497 18.364L12 13.4142L7.05025 18.364C6.65972 18.7545 6.02656 18.7545 5.63603 18.364C5.24551 17.9734 5.24551 17.3403 5.63603 16.9497L10.5858 12L5.63603 7.05025C5.24551 6.65972 5.24551 6.02656 5.63603 5.63603Z" fill="currentColor"/></svg>
			</button>
		</div>

		<!-- Main Content -->
		<div class="flex-1 overflow-y-auto touch-auto" style="-webkit-overflow-scrolling: touch;">
			{#if !selectedTab}
				<div class="px-4 pt-4" style="padding-bottom:calc(2rem + var(--sab, 0px))">
					<p class="text-[13px] text-[#6b6b6b] dark:text-[#8e8e93] px-4 mb-2 mt-1">
						{$i18n.t('Settings')}
					</p>
					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						{#each sections.slice(0, 6) as section, i (section.id)}
							{#if i > 0}
								<div class="h-px bg-[#e5e5ea] dark:bg-[#3a3a3c] ml-[54px]"></div>
							{/if}
							<button
								type="button"
								class="outline-none w-full flex items-center gap-3 px-4 py-[13px] active:bg-gray-50 dark:active:bg-[#3a3a3c] transition-colors"
								on:click={() => {
									selectedTab = section.id;
								}}
							>
								<span class="text-gray-500 dark:text-[#8e8e93] flex-shrink-0">
									<svelte:component this={section.icon} className="size-[19px]" strokeWidth="2" />
								</span>
								<span class="flex-1 text-left text-[15px] text-gray-900 dark:text-white"
									>{section.title}</span
								>
								{@html Chevron()}
							</button>
						{/each}
					</div>

					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						{#each sections.slice(6) as section, i (section.id)}
							{#if i > 0}
								<div class="h-px bg-[#e5e5ea] dark:bg-[#3a3a3c] ml-[54px]"></div>
							{/if}
							<button
								type="button"
								class="outline-none w-full flex items-center gap-3 px-4 py-[13px] active:bg-gray-50 dark:active:bg-[#3a3a3c] transition-colors"
								on:click={() => {
									selectedTab = section.id;
								}}
							>
								<span class="text-gray-500 dark:text-[#8e8e93] flex-shrink-0">
									<svelte:component this={section.icon} className="size-[19px]" strokeWidth="2" />
								</span>
								<span class="flex-1 text-left text-[15px] text-gray-900 dark:text-white"
									>{section.title}</span
								>
								{@html Chevron()}
							</button>
						{/each}
					</div>
				</div>
			{:else}
				<div class="px-4 pt-3" style="padding-bottom:calc(2rem + var(--sab, 0px))">
					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						<div class="px-4 py-4 text-gray-700 dark:text-gray-100">
							{#if selectedTab === 'general'}
								<General saveHandler={onSaved} />
							{:else if selectedTab === 'connections'}
								<Connections
									on:save={() => {
										toast.success($i18n.t('Settings saved successfully!'));
									}}
								/>
							{:else if selectedTab === 'models'}
								<Models />
							{:else if selectedTab === 'integrations'}
								<Integrations />
							{:else if selectedTab === 'web'}
								<WebSearch saveHandler={onSaved} />
							{:else if selectedTab === 'code-execution'}
								<CodeExecution saveHandler={onSaved} />
							{:else if selectedTab === 'users'}
								<Users embedded />
							{:else if selectedTab === 'functions'}
								<Functions />
							{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
</Drawer>
