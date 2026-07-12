<script lang="ts">
        import { getContext } from 'svelte';
        import { mobile } from '$lib/stores';

        import Modal from '../common/Modal.svelte';
        import AdminMobileDrawer from './AdminMobileDrawer.svelte';
        import XMark from '../icons/XMark.svelte';
        import GeneralSettingsIcon from '../icons/GeneralSettingsIcon.svelte';
        import UserGroup from '../icons/UserGroup.svelte';
        import Cube from '../icons/Cube.svelte';
        import Link from '../icons/Link.svelte';
        import WrenchAlt from '../icons/WrenchAlt.svelte';
        import GlobeAlt from '../icons/GlobeAlt.svelte';
        import CodeBracket from '../icons/CodeBracket.svelte';
        import Bolt from '../icons/Bolt.svelte';

        import Settings from './Settings.svelte';
        import Users from './Users.svelte';
        import Functions from './Functions.svelte';

        const i18n = getContext('i18n');

        export let show = false;

        const settingsTabIds = ['general', 'connections', 'models', 'integrations', 'web', 'code-execution'];

        const navSections: {
                title: string;
                items: { id: string; label: string; icon: any }[];
        }[] = [
                {
                        title: 'Settings',
                        items: [
                                { id: 'general', label: 'General', icon: GeneralSettingsIcon },
                                { id: 'connections', label: 'Connections', icon: Link },
                                { id: 'models', label: 'Models', icon: Cube },
                                { id: 'integrations', label: 'Integrations', icon: WrenchAlt },
                                { id: 'web', label: 'Web Search', icon: GlobeAlt },
                                { id: 'code-execution', label: 'Code Execution', icon: CodeBracket }
                        ]
                },
                {
                        title: '',
                        items: [
                                { id: 'users', label: 'Users', icon: UserGroup },
                                { id: 'functions', label: 'Functions', icon: Bolt }
                        ]
                }
        ];

        const tabLabels: Record<string, string> = {
                general: 'General',
                connections: 'Connections',
                models: 'Models',
                integrations: 'Integrations',
                web: 'Web Search',
                'code-execution': 'Code Execution',
                users: 'Users',
                functions: 'Functions'
        };

        $: activeLabel = $i18n.t(tabLabels[selectedTab] ?? 'Admin Panel');

        const tabClass = (id: string) =>
                `w-full outline-none flex items-center gap-3 px-3 py-2.5 rounded-full text-[14px] text-left transition-colors ${
                        selectedTab === id
                                ? 'bg-[#f2f2f2] dark:bg-[#272727] text-gray-900 dark:text-white'
                                : 'text-gray-600 dark:text-[#8A8A8D] hover:bg-[#f2f2f2] dark:hover:bg-[#272727] hover:text-gray-900 dark:hover:text-white'
                }`;

        let selectedTab = 'general';

        $: if (!show) {
                selectedTab = 'general';
        }
</script>

{#if $mobile}
<AdminMobileDrawer bind:show />
{:else}
<Modal
        size="lg"
        bind:show
        className="bg-[#f9f9f9] dark:bg-[#141414] rounded-[1.5rem] overflow-hidden"
>
        <div
                class="font-inter flex flex-col md:flex-row text-gray-700 dark:text-gray-100 h-[85dvh] md:h-[560px] max-h-[calc(100dvh-4rem)] overflow-hidden"
        >
                <!-- sidebar -->
                <div
                        role="tablist"
                        id="admin-panel-tabs-container"
                        class="tabs w-full md:w-[220px] flex-shrink-0 flex flex-row md:flex-col gap-0.5 py-2 px-2 md:py-4 border-b md:border-b-0 md:border-r border-gray-100 dark:border-zinc-800 overflow-x-auto md:overflow-x-visible md:overflow-y-auto"
                >
                        <div class="px-3 mb-0 md:mb-4 hidden md:block">
                                <span class="text-[16px] text-gray-900 dark:text-white font-normal"
                                        >{$i18n.t('Admin Panel')}</span
                                >
                        </div>

                        {#each navSections as section, sectionIdx}
                                {#if section.title}
                                        <div
                                                class="hidden md:block px-3 mt-2 mb-1 text-[11px] font-medium uppercase tracking-wide text-gray-400 dark:text-gray-600"
                                        >
                                                {$i18n.t(section.title)}
                                        </div>
                                {/if}
                                <nav class="flex flex-row md:flex-col gap-0.5 overflow-x-auto md:overflow-visible">
                                        {#each section.items as item (item.id)}
                                                <button
                                                        type="button"
                                                        role="tab"
                                                        aria-selected={selectedTab === item.id}
                                                        class={tabClass(item.id)}
                                                        on:click={() => {
                                                                selectedTab = item.id;
                                                        }}
                                                >
                                                        <div class="opacity-70">
                                                                <svelte:component this={item.icon} className="w-[18px] h-[18px]" />
                                                        </div>
                                                        <span class="whitespace-nowrap font-medium">{$i18n.t(item.label)}</span>
                                                </button>
                                        {/each}
                                </nav>
                                {#if sectionIdx < navSections.length - 1}
                                        <div class="hidden md:block h-px bg-gray-100 dark:bg-zinc-800 my-2 mx-3"></div>
                                {/if}
                        {/each}
                </div>

                <!-- content -->
                <div class="flex-1 flex flex-col bg-white dark:bg-[#141414] overflow-hidden">
                        <div class="px-7 pt-6 pb-3 flex items-center justify-between gap-3">
                                <div class="text-[17px] font-normal whitespace-nowrap">{activeLabel}</div>

                                <button
                                        class="outline-none p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
                                        on:click={() => {
                                                show = false;
                                        }}
                                >
                                        <XMark className="w-5 h-5" />
                                </button>
                        </div>
                        <div class="h-px bg-gray-100 dark:bg-zinc-800 mx-4"></div>
                        <div class="flex-1 overflow-y-auto px-7 py-5">
                                {#if settingsTabIds.includes(selectedTab)}
                                        <Settings embedded bind:selectedTab />
                                {:else if selectedTab === 'users'}
                                        <Users embedded />
                                {:else if selectedTab === 'functions'}
                                        <Functions />
                                {/if}
                        </div>
                </div>
        </div>
</Modal>
{/if}
