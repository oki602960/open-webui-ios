<script lang="ts">
	import { getContext } from 'svelte';
	import { toast } from 'svelte-sonner';
	import { goto } from '$app/navigation';
	import { showSidebar, config, user } from '$lib/stores';

	// @ts-ignore
	import fileSaver from 'file-saver';
	const { saveAs } = fileSaver;

	import {
		archiveChatById,
		getAllArchivedChats,
		getArchivedChatList,
		unarchiveAllChats
	} from '$lib/apis/chats';

	import Drawer from '../common/Drawer.svelte';
	import UserAvatar from '../common/UserAvatar.svelte';
	import Spinner from '../common/Spinner.svelte';
	import ConfirmDialog from '../common/ConfirmDialog.svelte';

	import Account from './Settings/Account.svelte';
	import General from './Settings/General.svelte';
	import Interface from './Settings/Interface.svelte';
	import DataControls from './Settings/DataControls.svelte';
	import Personalization from './Settings/Personalization.svelte';
	import Connections from './Settings/Connections.svelte';
	import Integrations from './Settings/Integrations.svelte';

	import GeneralSettingsIcon from '../icons/GeneralSettingsIcon.svelte';
	import InterfaceIcon from '../icons/InterfaceIcon.svelte';
	import Link from '../icons/Link.svelte';
	import IntegrationsIcon from '../icons/IntegrationsIcon.svelte';
	import Face from '../icons/Face.svelte';
	import DataControlsIcon from '../icons/DataControlsIcon.svelte';
	import AccountIcon from '../icons/AccountIcon.svelte';
	import AdminSettingsIcon from '../icons/AdminSettingsIcon.svelte';
	import Apps from '../icons/Apps.svelte';

	const i18n = getContext('i18n');

	export let show = false;
	export let getModels: Function;
	export let saveSettings: Function;

	export let selectedTab: string | null = null;

	let prevShow = false;
	$: if (show && !prevShow) {
		selectedTab = null;
		prevShow = true;
	} else if (!show) {
		prevShow = false;
	}

	// ── Archived chats state ──────────────────────────────────────
	let archivedChatList: any[] | null = null;
	let archivedPage = 1;
	let archivedQuery = '';
	let archivedAllLoaded = false;
	let archivedListLoading = false;
	let archivedUnarchivingAll = false;
	let showUnarchiveAllConfirm = false;
	let archivedSearchTimeout: any;

	const loadArchivedChats = async () => {
		archivedPage = 1;
		archivedChatList = null;
		archivedAllLoaded = false;
		const filter = {
			...(archivedQuery ? { query: archivedQuery } : {}),
			order_by: 'updated_at',
			direction: 'desc'
		};
		if (archivedQuery === '') {
			archivedChatList = await getArchivedChatList(localStorage.token, archivedPage, filter);
		} else {
			if (archivedSearchTimeout) clearTimeout(archivedSearchTimeout);
			archivedSearchTimeout = setTimeout(async () => {
				archivedChatList = await getArchivedChatList(localStorage.token, archivedPage, filter);
				archivedAllLoaded = (archivedChatList ?? []).length === 0;
			}, 400);
			return;
		}
		archivedAllLoaded = (archivedChatList ?? []).length === 0;
	};

	const loadMoreArchivedChats = async () => {
		archivedListLoading = true;
		archivedPage += 1;
		const filter = {
			...(archivedQuery ? { query: archivedQuery } : {}),
			order_by: 'updated_at',
			direction: 'desc'
		};
		const more = await getArchivedChatList(localStorage.token, archivedPage, filter);
		archivedAllLoaded = more.length === 0;
		if (more.length > 0) archivedChatList = [...(archivedChatList ?? []), ...more];
		archivedListLoading = false;
	};

	const unarchiveSingle = async (id: string) => {
		await archiveChatById(localStorage.token, id).catch((e) => toast.error(`${e}`));
		await loadArchivedChats();
	};

	const unarchiveAll = async () => {
		archivedUnarchivingAll = true;
		try {
			await unarchiveAllChats(localStorage.token);
			toast.success($i18n.t('All chats have been unarchived.'));
			await loadArchivedChats();
		} catch (e) {
			toast.error(`${e}`);
		} finally {
			archivedUnarchivingAll = false;
		}
	};

	const exportAllArchived = async () => {
		const chats = await getAllArchivedChats(localStorage.token);
		const blob = new Blob([JSON.stringify(chats)], { type: 'application/json' });
		saveAs(blob, `${$i18n.t('archived-chat-export')}-${Date.now()}.json`);
	};

	$: if (selectedTab === 'archived_chats' && show) {
		loadArchivedChats();
	}

	const userName = $user?.name || $user?.email || '';

	type Section = {
		id: string;
		title: string;
		icon: any;
		visible: boolean;
	};

	$: activeTitle =
		selectedTab === 'archived_chats'
			? $i18n.t('Archived Chats')
			: sections.find((s) => s.id === selectedTab)?.title ?? $i18n.t('Settings');

	$: sections = [
		{ id: 'general', title: $i18n.t('General'), icon: GeneralSettingsIcon, visible: true },
		{ id: 'interface', title: $i18n.t('Interface'), icon: InterfaceIcon, visible: true },
		{
			id: 'connections',
			title: $i18n.t('Connections'),
			icon: Link,
			visible:
				$user?.role === 'admin' ||
				($user?.role === 'user' && $config?.features?.enable_direct_connections)
		},
		{
			id: 'tools',
			title: $i18n.t('Integrations'),
			icon: IntegrationsIcon,
			visible:
				$user?.role === 'admin' ||
				($user?.role === 'user' && $user?.permissions?.features?.direct_tool_servers)
		},
		{ id: 'personalization', title: $i18n.t('Personalization'), icon: Face, visible: true },
		{ id: 'data_controls', title: $i18n.t('Data Controls'), icon: DataControlsIcon, visible: true },
		{ id: 'account', title: $i18n.t('Account'), icon: AccountIcon, visible: true }
	].filter((s) => s.visible) as Section[];

	const Chevron = () => `
		<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-[18px] h-[18px] text-[#c7c7cc] dark:text-[#48484a] flex-shrink-0">
			<path fill-rule="evenodd" d="M7.21 14.77a.75.75 0 01.02-1.06L11.168 10 7.23 6.29a.75.75 0 111.04-1.08l4.5 4.25a.75.75 0 010 1.08l-4.5 4.25a.75.75 0 01-1.06-.02z" clip-rule="evenodd" />
		</svg>
	`;

	const handleClose = () => {
		selectedTab = null;
		show = false;
	};

	const onSaved = () => {
		toast.success($i18n.t('Settings saved successfully!'));
	};
</script>

<ConfirmDialog
	bind:show={showUnarchiveAllConfirm}
	message={$i18n.t('Are you sure you want to unarchive all archived chats?')}
	confirmLabel={$i18n.t('Unarchive All')}
	on:confirm={unarchiveAll}
/>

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
				<!-- Main settings list -->
				<div class="px-4 pt-1" style="padding-bottom:calc(2rem + var(--sab, 0px))">
				<!-- Profile (only on main list) -->
				{#if $user}
					<div class="flex flex-col items-center pt-3 pb-5">
						<UserAvatar name={userName} className="w-[76px] h-[76px]" />
						<span class="mt-2.5 text-[17px] font-semibold text-gray-900 dark:text-white">{userName}</span>
					</div>
				{/if}
					<p class="text-[13px] text-[#6b6b6b] dark:text-[#8e8e93] px-4 mb-2 mt-1">
						{$i18n.t('Settings')}
					</p>
					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						{#each sections as section, i (section.id)}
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

					<!-- Archived Chats -->
					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						<button
							type="button"
							class="outline-none w-full flex items-center gap-3 px-4 py-[13px] active:bg-gray-50 dark:active:bg-[#3a3a3c] transition-colors"
							on:click={() => {
								selectedTab = 'archived_chats';
							}}
						>
							<span class="text-gray-500 dark:text-[#8e8e93] flex-shrink-0">
								<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-[19px]">
									<path stroke-linecap="round" stroke-linejoin="round" d="m20.25 7.5-.625 10.632a2.25 2.25 0 0 1-2.247 2.118H6.622a2.25 2.25 0 0 1-2.247-2.118L3.75 7.5M10 11.25h4M3.375 7.5h17.25c.621 0 1.125-.504 1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125Z" />
								</svg>
							</span>
							<span class="flex-1 text-left text-[15px] text-gray-900 dark:text-white"
								>{$i18n.t('Archived Chats')}</span
							>
							{@html Chevron()}
						</button>
					</div>

					{#if $user?.role === 'admin'}
						<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
							<button
								type="button"
								class="outline-none w-full flex items-center gap-3 px-4 py-[13px] active:bg-gray-50 dark:active:bg-[#3a3a3c] transition-colors"
								on:click={async () => {
									await goto('/admin/settings');
									handleClose();
								}}
							>
								<span class="text-gray-500 dark:text-[#8e8e93] flex-shrink-0">
									<AdminSettingsIcon className="size-[19px]" />
								</span>
								<span class="flex-1 text-left text-[15px] text-gray-900 dark:text-white"
									>{$i18n.t('Admin Settings')}</span
								>
								{@html Chevron()}
							</button>
						</div>
					{/if}
				</div>

			{:else if selectedTab === 'archived_chats'}
				<!-- Archived Chats Panel -->
				<div class="flex flex-col h-full px-4 pt-2" style="padding-bottom:calc(1rem + var(--sab, 0px))">
					<!-- Search -->
					<div class="flex items-center gap-2 bg-white dark:bg-[#2c2c2e] rounded-[1rem] px-3 py-2 mb-3 flex-shrink-0">
						<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4 text-gray-400 flex-shrink-0">
							<path fill-rule="evenodd" d="M9 3.5a5.5 5.5 0 100 11 5.5 5.5 0 000-11zM2 9a7 7 0 1112.452 4.391l3.328 3.329a.75.75 0 11-1.06 1.06l-3.329-3.328A7 7 0 012 9z" clip-rule="evenodd" />
						</svg>
						<input
							class="flex-1 text-sm bg-transparent outline-none text-gray-900 dark:text-white placeholder-gray-400"
							bind:value={archivedQuery}
							on:input={loadArchivedChats}
							placeholder={$i18n.t('Search Chats')}
							maxlength="500"
						/>
						{#if archivedQuery}
							<button
								class="text-gray-400"
								on:click={() => {
									archivedQuery = '';
									loadArchivedChats();
								}}
							>
								<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="w-4 h-4">
									<path d="M6.28 5.22a.75.75 0 00-1.06 1.06L8.94 10l-3.72 3.72a.75.75 0 101.06 1.06L10 11.06l3.72 3.72a.75.75 0 101.06-1.06L11.06 10l3.72-3.72a.75.75 0 00-1.06-1.06L10 8.94 6.28 5.22z" />
								</svg>
							</button>
						{/if}
					</div>

					<!-- Chat list -->
					<div class="flex-1 overflow-y-auto touch-auto min-h-0" style="-webkit-overflow-scrolling: touch;">
						{#if archivedChatList === null}
							<div class="flex justify-center items-center h-24">
								<Spinner className="size-5" />
							</div>
						{:else if archivedChatList.length === 0}
							<div class="flex justify-center items-center h-24 text-sm text-gray-400 dark:text-gray-500">
								{$i18n.t('You have no archived conversations.')}
							</div>
						{:else}
							<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-3">
								{#each archivedChatList as chat, idx (chat.id)}
									{#if idx > 0}
										<div class="h-px bg-[#e5e5ea] dark:bg-[#3a3a3c] ml-4"></div>
									{/if}
									<div class="flex items-center gap-2 px-4 py-[13px]">
										<a
											href="/c/{chat.id}"
											class="flex-1 text-[15px] text-gray-900 dark:text-white truncate"
											on:click={() => {
												showSidebar.set(false);
												handleClose();
											}}
										>{chat.title}</a>
										<button
											class="flex-shrink-0 p-1 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
											title={$i18n.t('Unarchive Chat')}
											on:click={() => unarchiveSingle(chat.id)}
										>
											<svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" stroke-width="1.5" stroke="currentColor" class="size-4">
												<path stroke-linecap="round" stroke-linejoin="round" d="M9 8.25H7.5a2.25 2.25 0 0 0-2.25 2.25v9a2.25 2.25 0 0 0 2.25 2.25h9a2.25 2.25 0 0 0 2.25-2.25v-9a2.25 2.25 0 0 0-2.25-2.25H15m0-3-3-3m0 0-3 3m3-3V15" />
											</svg>
										</button>
									</div>
								{/each}
							</div>

							{#if !archivedAllLoaded}
								<button
									class="w-full text-sm text-gray-500 dark:text-gray-400 py-2 flex justify-center"
									on:click={loadMoreArchivedChats}
									disabled={archivedListLoading}
								>
									{#if archivedListLoading}
										<Spinner className="size-4" />
									{:else}
										{$i18n.t('Load more')}
									{/if}
								</button>
							{/if}
						{/if}
					</div>

					<!-- Actions -->
					<div class="flex gap-2 mt-3 flex-shrink-0">
						<button
							class="flex-1 py-2.5 text-[13px] font-medium rounded-[1rem] bg-white dark:bg-[#2c2c2e] text-gray-700 dark:text-gray-200 active:opacity-70 transition"
							disabled={archivedUnarchivingAll}
							on:click={() => { showUnarchiveAllConfirm = true; }}
						>
							{#if archivedUnarchivingAll}
								<Spinner className="size-4 mx-auto" />
							{:else}
								{$i18n.t('Unarchive All')}
							{/if}
						</button>
						<button
							class="flex-1 py-2.5 text-[13px] font-medium rounded-[1rem] bg-white dark:bg-[#2c2c2e] text-gray-700 dark:text-gray-200 active:opacity-70 transition"
							on:click={exportAllArchived}
						>
							{$i18n.t('Export All')}
						</button>
					</div>
				</div>

			{:else}
				<!-- Settings tab content -->
				<div class="px-4 pt-3" style="padding-bottom:calc(2rem + var(--sab, 0px))">
					<div class="bg-white dark:bg-[#2c2c2e] rounded-[1.5rem] overflow-hidden mb-5">
						<div class="px-4 py-4 text-gray-700 dark:text-gray-100">
							{#if selectedTab === 'general'}
								<General {getModels} {saveSettings} on:save={onSaved} />
							{:else if selectedTab === 'interface'}
								<Interface {saveSettings} on:save={onSaved} />
							{:else if selectedTab === 'connections'}
								<Connections
									saveSettings={async (updated) => {
										await saveSettings(updated);
										onSaved();
									}}
								/>
							{:else if selectedTab === 'tools'}
								<Integrations
									saveSettings={async (updated) => {
										await saveSettings(updated);
										onSaved();
									}}
								/>
							{:else if selectedTab === 'personalization'}
								<Personalization {saveSettings} on:save={onSaved} />
							{:else if selectedTab === 'data_controls'}
								<DataControls {saveSettings} />
							{:else if selectedTab === 'account'}
								<Account {saveSettings} saveHandler={onSaved} />
									{/if}
						</div>
					</div>
				</div>
			{/if}
		</div>
	</div>
</Drawer>
