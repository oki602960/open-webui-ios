<script>
        import { getContext, tick, onMount } from 'svelte';
        import { page } from '$app/stores';
        import { goto } from '$app/navigation';
        import { toast } from 'svelte-sonner';

        import { config } from '$lib/stores';
        import { getBackendConfig } from '$lib/apis';
        import Database from './Settings/Database.svelte';

        import General from './Settings/General.svelte';
        import Pipelines from './Settings/Pipelines.svelte';
        import Audio from './Settings/Audio.svelte';
        import Images from './Settings/Images.svelte';
        import Interface from './Settings/Interface.svelte';
        import Models from './Settings/Models.svelte';
        import Connections from './Settings/Connections.svelte';
        import WebSearch from './Settings/WebSearch.svelte';

        import CodeExecution from './Settings/CodeExecution.svelte';
        import Integrations from './Settings/Integrations.svelte';

        import ChartBar from '../icons/ChartBar.svelte';
        import Search from '../icons/Search.svelte';
        import XMark from '../icons/XMark.svelte';

        const i18n = getContext('i18n');

        export let embedded = false;
        export let selectedTab = 'general';

        // Get current tab from URL pathname, default to 'general'
        // Skipped when embedded (e.g. inside the Admin Panel modal), where
        // tab switching is handled locally instead of via routing.
        $: if (!embedded) {
                const pathParts = $page.url.pathname.split('/');
                const tabFromPath = pathParts[pathParts.length - 1];
                selectedTab = [
                        'general',
                        'connections',
                        'models',
                        'integrations',
                        'web',
                        'code-execution',
                        'interface',
                        'audio',
                        'images',
                        'pipelines',
                        'db'
                ].includes(tabFromPath)
                        ? tabFromPath
                        : 'general';
        }

        $: if (selectedTab) {
                // scroll to selectedTab
                scrollToTab(selectedTab);
        }

        const scrollToTab = (tabId) => {
                const tabElement = document.getElementById(tabId);
                if (tabElement) {
                        tabElement.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });
                }
        };

        let search = '';
        let searchDebounceTimeout;
        let filteredSettings = [];

        const allSettings = [
                {
                        id: 'general',
                        title: 'General',
                        route: '/admin/settings/general',
                        keywords: [
                                'general',
                                'admin',
                                'settings',
                                'version',
                                'update',
                                'language',
                                'theme',
                                'data',
                                'users',
                                'roles',
                                'ldap',
                                'authentication',
                                'reverse proxy',
                                'webhook',
                                'community',
                                'channels'
                        ]
                },
                {
                        id: 'connections',
                        title: 'Connections',
                        route: '/admin/settings/connections',
                        keywords: [
                                'connections',
                                'ollama',
                                'openai',
                                'api',
                                'base url',
                                'direct connections',
                                'proxy',
                                'key'
                        ]
                },
                {
                        id: 'models',
                        title: 'Models',
                        route: '/admin/settings/models',
                        keywords: [
                                'models',
                                'pull',
                                'delete',
                                'create',
                                'edit',
                                'modelfile',
                                'gguf',
                                'import',
                                'export'
                        ]
                },
                // Evaluations tab removed
                {
                        id: 'integrations',
                        title: 'Integrations',
                        route: '/admin/settings/integrations',
                        keywords: ['tools', 'integrations', 'plugins', 'extensions', 'functions', 'openapi', 'server']
                },
                {
                        id: 'web',
                        title: 'Web Search',
                        route: '/admin/settings/web',
                        keywords: [
                                'web search',
                                'google',
                                'bing',
                                'duckduckgo',
                                'serp',
                                'searxng',
                                'moojeh',
                                'yacy',
                                'serper',
                                'serply',
                                'tavily',
                                'exa',
                                'perplexity',
                                'firecrawl'
                        ]
                },
                {
                        id: 'code-execution',
                        title: 'Code Execution',
                        route: '/admin/settings/code-execution',
                        keywords: ['code execution', 'python', 'sandbox', 'compiler', 'jupyter', 'interpreter']
                },
                // Interface, Audio, Images, Pipelines, Database tabs removed
        ];

        const setFilteredSettings = () => {
                filteredSettings = allSettings.filter((tab) => {
                        const searchTerm = search.toLowerCase().trim();
                        return (
                                search === '' ||
                                tab.title.toLowerCase().includes(searchTerm) ||
                                tab.keywords.some((keyword) => keyword.includes(searchTerm))
                        );
                });
        };

        const searchDebounceHandler = () => {
                if (searchDebounceTimeout) {
                        clearTimeout(searchDebounceTimeout);
                }

                searchDebounceTimeout = setTimeout(() => {
                        setFilteredSettings();
                }, 100);
        };

        onMount(() => {
                const containerElement = document.getElementById('admin-settings-tabs-container');

                if (containerElement) {
                        containerElement.addEventListener('wheel', function (event) {
                                if (event.deltaY !== 0) {
                                        // Adjust horizontal scroll position based on vertical scroll
                                        containerElement.scrollLeft += event.deltaY;
                                }
                        });
                }

                setFilteredSettings();
                // Scroll to the selected tab on mount
                scrollToTab(selectedTab);
        });
</script>

<div
        class="flex flex-col w-full h-full pb-2 {embedded ? '' : 'lg:flex-row lg:space-x-4'}"
>
        <div
                id="admin-settings-tabs-container"
                class="{embedded
                        ? 'hidden'
                        : 'tabs mx-[16px] lg:mx-0 lg:px-[16px] flex flex-row overflow-x-auto gap-2.5 max-w-full lg:gap-1 lg:flex-col lg:flex-none lg:w-50 dark:text-gray-200 text-sm font-medium text-left scrollbar-none'}"
        >
                <div
                        class="{embedded
                                ? 'hidden'
                                : 'hidden lg:flex'} w-full rounded-full px-2.5 gap-2 bg-gray-100/80 dark:bg-gray-850/80 backdrop-blur-2xl my-1 -mx-1 mt-1.5"
                        id="settings-search"
                >
                        <div class="self-center rounded-l-xl bg-transparent">
                                <Search className="size-3.5" strokeWidth="1.5" />
                        </div>
                        <label class="sr-only" for="search-input-settings-modal">{$i18n.t('Search')}</label>
                        <input
                                class="w-full py-1 text-sm bg-transparent dark:text-gray-300 outline-hidden"
                                bind:value={search}
                                id="search-input-settings-modal"
                                on:input={searchDebounceHandler}
                                placeholder={$i18n.t('Search')}
                        />
                </div>

                <!-- {$i18n.t('General')} -->
                <!-- {$i18n.t('Connections')} -->
                <!-- {$i18n.t('Models')} -->
                <!-- {$i18n.t('Evaluations')} -->
                <!-- {$i18n.t('Integrations')} -->
                <!-- {$i18n.t('Documents')} -->
                <!-- {$i18n.t('Web Search')} -->
                <!-- {$i18n.t('Code Execution')} -->
                <!-- {$i18n.t('Interface')} -->
                <!-- {$i18n.t('Audio')} -->
                <!-- {$i18n.t('Images')} -->
                <!-- {$i18n.t('Pipelines')} -->
                <!-- {$i18n.t('Database')} -->
                {#each filteredSettings as tab (tab.id)}
                        <a
                                id={tab.id}
                                href={embedded ? undefined : tab.route}
                                draggable="false"
                                on:click={(e) => {
                                        if (embedded) {
                                                e.preventDefault();
                                                selectedTab = tab.id;
                                        }
                                }}
                                class="px-0.5 py-1 min-w-fit rounded-lg {embedded
                                        ? 'flex-none'
                                        : 'flex-1 lg:flex-none'} flex text-right transition select-none {selectedTab ===
                                tab.id
                                        ? ''
                                        : ' text-gray-300 dark:text-gray-600 hover:text-gray-700 dark:hover:text-white'}"
                        >
                                <div class=" self-center mr-2">
                                        {#if tab.id === 'general'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path fill-rule="evenodd" d="M11.568 3.5a1 1 0 0 0-.863.494l-.811 1.381A3.001 3.001 0 0 1 7.33 6.856l-1.596.013a1 1 0 0 0-.858.501l-.439.761a1 1 0 0 0-.004.992l.792 1.4a3 3 0 0 1 0 2.954l-.792 1.4a1 1 0 0 0 .004.992l.439.76a1 1 0 0 0 .858.502l1.596.013a3 3 0 0 1 2.564 1.48l.811 1.382a1 1 0 0 0 .863.494h.87a1 1 0 0 0 .862-.494l.812-1.381a3.001 3.001 0 0 1 2.563-1.481l1.596-.013a1 1 0 0 0 .86-.501l.438-.761a1 1 0 0 0 .004-.992l-.793-1.4a3 3 0 0 1 0-2.954l.793-1.4a1 1 0 0 0-.004-.992l-.439-.76a1 1 0 0 0-.858-.502l-1.597-.013a3 3 0 0 1-2.563-1.48L13.3 3.993a1 1 0 0 0-.862-.494h-.87ZM8.98 2.981A3.001 3.001 0 0 1 11.568 1.5h.87c1.064 0 2.049.564 2.588 1.481l.811 1.382a1 1 0 0 0 .855.494l1.596.013a3 3 0 0 1 2.575 1.502l.44.76a3 3 0 0 1 .011 2.975l-.792 1.4a1 1 0 0 0 0 .985l.792 1.401a3 3 0 0 1-.012 2.974l-.439.761a3.001 3.001 0 0 1-2.575 1.503l-1.597.012a1 1 0 0 0-.854.494l-.811 1.382a3.001 3.001 0 0 1-2.588 1.481h-.87a3.001 3.001 0 0 1-2.588-1.481l-.811-1.382a1 1 0 0 0-.855-.494l-1.596-.012a3.001 3.001 0 0 1-2.576-1.503l-.438-.76a3 3 0 0 1-.013-2.975l.793-1.4a1 1 0 0 0 0-.985l-.793-1.4a3 3 0 0 1 .013-2.975l.438-.761A3.001 3.001 0 0 1 5.718 4.87l1.596-.013a1 1 0 0 0 .855-.494l.81-1.382Z" clip-rule="evenodd" /><path fill-rule="evenodd" d="M12.003 10.5a1.5 1.5 0 1 0 0 3 1.5 1.5 0 0 0 0-3ZM8.502 12a3.5 3.5 0 1 1 7 .001 3.5 3.5 0 0 1-7-.001Z" clip-rule="evenodd" /></svg>
                                        {:else if tab.id === 'connections'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path d="M8.75 17.25C8.75 16.1454 7.85457 15.25 6.75 15.25C5.64543 15.25 4.75 16.1454 4.75 17.25C4.75 18.3546 5.64543 19.25 6.75 19.25C7.85457 19.25 8.75 18.3546 8.75 17.25ZM19.25 17.25C19.25 16.1454 18.3546 15.25 17.25 15.25C16.1454 15.25 15.25 16.1454 15.25 17.25C15.25 18.3546 16.1454 19.25 17.25 19.25C18.3546 19.25 19.25 18.3546 19.25 17.25ZM8.75 6.75C8.75 5.64543 7.85457 4.75 6.75 4.75C5.64543 4.75 4.75 5.64543 4.75 6.75C4.75 7.85457 5.64543 8.75 6.75 8.75C7.85457 8.75 8.75 7.85457 8.75 6.75ZM19.25 6.75C19.25 5.64543 18.3546 4.75 17.25 4.75C16.1454 4.75 15.25 5.64543 15.25 6.75C15.25 7.85457 16.1454 8.75 17.25 8.75C18.3546 8.75 19.25 7.85457 19.25 6.75ZM21.25 17.25C21.25 19.4591 19.4591 21.25 17.25 21.25C15.0409 21.25 13.25 19.4591 13.25 17.25C13.25 15.0409 15.0409 13.25 17.25 13.25C19.4591 13.25 21.25 15.0409 21.25 17.25ZM10.75 6.75C10.75 8.95914 8.95914 10.75 6.75 10.75C4.54086 10.75 2.75 8.95914 2.75 6.75C2.75 4.54086 4.54086 2.75 6.75 2.75C8.95914 2.75 10.75 4.54086 10.75 6.75ZM21.25 6.75C21.25 8.95914 19.4591 10.75 17.25 10.75C16.508 10.75 15.8134 10.5474 15.2178 10.1953L10.1953 15.2178C10.5474 15.8134 10.75 16.508 10.75 17.25C10.75 19.4591 8.95914 21.25 6.75 21.25C4.54086 21.25 2.75 19.4591 2.75 17.25C2.75 15.0409 4.54086 13.25 6.75 13.25C7.49157 13.25 8.18587 13.452 8.78125 13.8037L13.8037 8.78125C13.452 8.18587 13.25 7.49157 13.25 6.75C13.25 4.54086 15.0409 2.75 17.25 2.75C19.4591 2.75 21.25 4.54086 21.25 6.75Z" fill="currentColor" /></svg>
                                        {:else if tab.id === 'models'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path fill-rule="evenodd" d="M12.5 3.444a1 1 0 0 0-1 0l-6.253 3.61 6.768 3.807 6.955-3.682-6.47-3.735Zm7.16 5.632L13 12.602v7.666l6.16-3.556a1 1 0 0 0 .5-.867V9.076ZM11 20.268v-7.683L4.34 8.839v7.006a1 1 0 0 0 .5.867L11 20.268Zm-.5-18.557a3 3 0 0 1 3 0l6.66 3.846a3 3 0 0 1 1.5 2.598v7.69a3 3 0 0 1-1.5 2.598L13.5 22.29a3 3 0 0 1-3 0l-6.66-3.846a3 3 0 0 1-1.5-2.598v-7.69a3 3 0 0 1 1.5-2.598L10.5 1.71Z" clip-rule="evenodd" /></svg>
                                        {:else if tab.id === 'integrations'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path d="M14.5 4a5.5 5.5 0 0 0-5.078 7.616 1 1 0 0 1-.216 1.092l-4.749 4.75a1.475 1.475 0 0 0 2.086 2.085l4.749-4.749a1 1 0 0 1 1.092-.216A5.5 5.5 0 0 0 20 9.414l-1.293 1.293a3.828 3.828 0 1 1-5.414-5.414L14.585 4H14.5ZM7 9.5a7.5 7.5 0 0 1 9.969-7.084 1 1 0 0 1 .378 1.651l-2.64 2.64a1.829 1.829 0 0 0 2.586 2.586l2.64-2.64a1 1 0 0 1 1.651.378 7.5 7.5 0 0 1-9.328 9.627l-4.299 4.3a3.475 3.475 0 0 1-4.914-4.915l4.299-4.299A7.497 7.497 0 0 1 7 9.5Z" /></svg>
                                        {:else if tab.id === 'documents'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        class="w-4 h-4"
                                                >
                                                        <path d="M11.625 16.5a1.875 1.875 0 1 0 0-3.75 1.875 1.875 0 0 0 0 3.75Z" />
                                                        <path
                                                                fill-rule="evenodd"
                                                                d="M5.625 1.5H9a3.75 3.75 0 0 1 3.75 3.75v1.875c0 1.036.84 1.875 1.875 1.875H16.5a3.75 3.75 0 0 1 3.75 3.75v7.875c0 1.035-.84 1.875-1.875 1.875H5.625a1.875 1.875 0 0 1-1.875-1.875V3.375c0-1.036.84-1.875 1.875-1.875Zm6 16.5c.66 0 1.277-.19 1.797-.518l1.048 1.048a.75.75 0 0 0 1.06-1.06l-1.047-1.048A3.375 3.375 0 1 0 11.625 18Z"
                                                                clip-rule="evenodd"
                                                        />
                                                        <path
                                                                d="M14.25 5.25a5.23 5.23 0 0 0-1.279-3.434 9.768 9.768 0 0 1 6.963 6.963A5.23 5.23 0 0 0 16.5 7.5h-1.875a.375.375 0 0 1-.375-.375V5.25Z"
                                                        />
                                                </svg>
                                        {:else if tab.id === 'web'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path fill-rule="evenodd" clip-rule="evenodd" d="M2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12ZM11.9851 4.00291C11.9744 4.00615 11.953 4.01416 11.921 4.03356C11.7908 4.11248 11.5742 4.32444 11.325 4.77696C11.0839 5.21453 10.8521 5.8046 10.6514 6.53263C10.3148 7.75315 10.0844 9.29169 10.019 11H13.981C13.9156 9.29169 13.6852 7.75315 13.3486 6.53263C13.1479 5.8046 12.9161 5.21453 12.675 4.77696C12.4258 4.32444 12.2092 4.11248 12.079 4.03356C12.047 4.01416 12.0256 4.00615 12.0149 4.00291C12.0067 4.00046 12.001 4.00006 11.9996 4C11.9982 4.00006 11.9933 4.00046 11.9851 4.00291ZM8.01766 11C8.08396 9.13314 8.33431 7.41167 8.72334 6.00094C8.87366 5.45584 9.04762 4.94639 9.24523 4.48694C6.48462 5.49946 4.43722 7.9901 4.06189 11H8.01766ZM4.06189 13H8.01766C8.09487 15.1737 8.42177 17.1555 8.93 18.6802C9.02641 18.9694 9.13134 19.2483 9.24522 19.5131C6.48461 18.5005 4.43722 16.0099 4.06189 13ZM10.019 13C10.0955 14.9972 10.3973 16.7574 10.8274 18.0477C11.0794 18.8038 11.3575 19.3436 11.6177 19.6737C11.7455 19.8359 11.8494 19.9225 11.9186 19.9649C11.9515 19.9852 11.9736 19.9935 11.9847 19.9969C11.9948 20 11.9999 20 11.9999 20C11.9999 20 12.0049 20.0001 12.0153 19.9969C12.0264 19.9935 12.0485 19.9852 12.0814 19.9649C12.1506 19.9225 12.2545 19.8359 12.3823 19.6737C12.6425 19.3436 12.9206 18.8038 13.1726 18.0477C13.6027 16.7574 13.9045 14.9972 13.981 13H10.019ZM15.9823 13C15.9051 15.1737 15.5782 17.1555 15.07 18.6802C14.9736 18.9694 14.8687 19.2483 14.7548 19.5131C17.5154 18.5005 19.5628 16.0099 19.9381 13H15.9823ZM19.9381 11C19.5628 7.99009 17.5154 5.49946 14.7548 4.48694C14.9524 4.94639 15.1263 5.45584 15.2767 6.00094C15.6657 7.41167 15.916 9.13314 15.9823 11H19.9381Z" /></svg>
                                        {:else if tab.id === 'code-execution'}
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="w-4 h-4"><path d="M7.79289 9.04289C8.18342 8.65237 8.81658 8.65237 9.20711 9.04289L11.4571 11.2929C11.8476 11.6834 11.8476 12.3166 11.4571 12.7071L9.20711 14.9571C8.81658 15.3476 8.18342 15.3476 7.79289 14.9571C7.40237 14.5666 7.40237 13.9334 7.79289 13.5429L9.33579 12L7.79289 10.4571C7.40237 10.0666 7.40237 9.43342 7.79289 9.04289ZM12.25 14.25C12.25 13.6977 12.6977 13.25 13.25 13.25H15.5C16.0523 13.25 16.5 13.6977 16.5 14.25C16.5 14.8023 16.0523 15.25 15.5 15.25H13.25C12.6977 15.25 12.25 14.8023 12.25 14.25Z" fill="currentColor" /><path d="M2 8C2 5.79086 3.79086 4 6 4C6.55228 4 7 4.44772 7 5C7 5.55228 6.55228 6 6 6C4.89543 6 4 6.89543 4 8V16C4 17.1046 4.89543 18 6 18C6.55228 18 7 18.4477 7 19C7 19.5523 6.55228 20 6 20C3.79086 20 2 18.2091 2 16V8ZM17 5C17 4.44772 17.4477 4 18 4C20.2091 4 22 5.79086 22 8V16C22 18.2091 20.2091 20 18 20C17.4477 20 17 19.5523 17 19C17 18.4477 17.4477 18 18 18C19.1046 18 20 17.1046 20 16V8C20 6.89543 19.1046 6 18 6C17.4477 6 17 5.55228 17 5Z" fill="currentColor" /></svg>
                                        {:else if tab.id === 'interface'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 16 16"
                                                        fill="currentColor"
                                                        class="w-4 h-4"
                                                >
                                                        <path
                                                                fill-rule="evenodd"
                                                                d="M2 4.25A2.25 2.25 0 0 1 4.25 2h7.5A2.25 2.25 0 0 1 14 4.25v5.5A2.25 2.25 0 0 1 11.75 12h-1.312c.1.128.21.248.328.36a.75.75 0 0 1 .234.545v.345a.75.75 0 0 1-.75.75h-4.5a.75.75 0 0 1-.75-.75v-.345a.75.75 0 0 1 .234-.545c.118-.111.228-.232.328-.36H4.25A2.25 2.25 0 0 1 2 9.75v-5.5Zm2.25-.75a.75.75 0 0 0-.75.75v4.5c0 .414.336.75.75.75h7.5a.75.75 0 0 0 .75-.75v-4.5a.75.75 0 0 0-.75-.75h-7.5Z"
                                                                clip-rule="evenodd"
                                                        />
                                                </svg>
                                        {:else if tab.id === 'audio'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 16 16"
                                                        fill="currentColor"
                                                        class="w-4 h-4"
                                                >
                                                        <path
                                                                d="M7.557 2.066A.75.75 0 0 1 8 2.75v10.5a.75.75 0 0 1-1.248.56L3.59 11H2a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h1.59l3.162-2.81a.75.75 0 0 1 .805-.124ZM12.95 3.05a.75.75 0 1 0-1.06 1.06 5.5 5.5 0 0 1 0 7.78.75.75 0 1 0 1.06 1.06 7 7 0 0 0 0-9.9Z"
                                                        />
                                                        <path
                                                                d="M10.828 5.172a.75.75 0 1 0-1.06 1.06 2.5 2.5 0 0 1 0 3.536.75.75 0 1 0 1.06 1.06 4 4 0 0 0 0-5.656Z"
                                                        />
                                                </svg>
                                        {:else if tab.id === 'images'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 16 16"
                                                        fill="currentColor"
                                                        class="w-4 h-4"
                                                >
                                                        <path
                                                                fill-rule="evenodd"
                                                                d="M2 4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V4Zm10.5 5.707a.5.5 0 0 0-.146-.353l-1-1a.5.5 0 0 0-.708 0L9.354 9.646a.5.5 0 0 1-.708 0L6.354 7.354a.5.5 0 0 0-.708 0l-2 2a.5.5 0 0 0-.146.353V12a.5.5 0 0 0 .5.5h8a.5.5 0 0 0 .5-.5V9.707ZM12 5a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z"
                                                                clip-rule="evenodd"
                                                        />
                                                </svg>
                                        {:else if tab.id === 'pipelines'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 24 24"
                                                        fill="currentColor"
                                                        class="size-4"
                                                >
                                                        <path
                                                                d="M11.644 1.59a.75.75 0 0 1 .712 0l9.75 5.25a.75.75 0 0 1 0 1.32l-9.75 5.25a.75.75 0 0 1-.712 0l-9.75-5.25a.75.75 0 0 1 0-1.32l9.75-5.25Z"
                                                        />
                                                        <path
                                                                d="m3.265 10.602 7.668 4.129a2.25 2.25 0 0 0 2.134 0l7.668-4.13 1.37.739a.75.75 0 0 1 0 1.32l-9.75 5.25a.75.75 0 0 1-.71 0l-9.75-5.25a.75.75 0 0 1 0-1.32l1.37-.738Z"
                                                        />
                                                        <path
                                                                d="m10.933 19.231-7.668-4.13-1.37.739a.75.75 0 0 0 0 1.32l9.75 5.25c.221.12.489.12.71 0l9.75-5.25a.75.75 0 0 0 0-1.32l-1.37-.738-7.668 4.13a2.25 2.25 0 0 1-2.134-.001Z"
                                                        />
                                                </svg>
                                        {:else if tab.id === 'db'}
                                                <svg
                                                        xmlns="http://www.w3.org/2000/svg"
                                                        viewBox="0 0 16 16"
                                                        fill="currentColor"
                                                        class="w-4 h-4"
                                                >
                                                        <path d="M8 7c3.314 0 6-1.343 6-3s-2.686-3-6-3-6 1.343-6 3 2.686 3 6 3Z" />
                                                        <path
                                                                d="M8 8.5c1.84 0 3.579-.37 4.914-1.037A6.33 6.33 0 0 0 14 6.78V8c0 1.657-2.686 3-6 3S2 9.657 2 8V6.78c.346.273.72.5 1.087.683C4.42 8.131 6.16 8.5 8 8.5Z"
                                                        />
                                                        <path
                                                                d="M8 12.5c1.84 0 3.579-.37 4.914-1.037.366-.183.74-.41 1.086-.684V12c0 1.657-2.686 3-6 3s-6-1.343-6-3v-1.22c.346.273.72.5 1.087.683C4.42 12.131 6.16 12.5 8 12.5Z"
                                                        />
                                                </svg>
                                        {/if}
                                </div>
                                <div class=" self-center">{$i18n.t(tab.title)}</div>
                        </a>
                {/each}
        </div>

        <div
                class="flex-1 {embedded
                        ? ''
                        : 'mt-3 lg:mt-1 px-[16px] lg:pr-[16px] lg:pl-0'} overflow-y-scroll scrollbar-hidden"
        >
                {#if selectedTab === 'general'}
                        <General
                                saveHandler={async () => {
                                        toast.success($i18n.t('Settings saved successfully!'));

                                        await tick();
                                        await config.set(await getBackendConfig());
                                }}
                        />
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
                        <WebSearch
                                saveHandler={async () => {
                                        toast.success($i18n.t('Settings saved successfully!'));

                                        await tick();
                                        await config.set(await getBackendConfig());
                                }}
                        />
                {:else if selectedTab === 'code-execution'}
                        <CodeExecution
                                saveHandler={async () => {
                                        toast.success($i18n.t('Settings saved successfully!'));

                                        await tick();
                                        await config.set(await getBackendConfig());
                                }}
                        />
                {/if}
        </div>
</div>
