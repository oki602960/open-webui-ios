<script lang="ts">
        import { toast } from 'svelte-sonner';
        import { v4 as uuidv4 } from 'uuid';
        import Sortable from 'sortablejs';

        import { goto } from '$app/navigation';
        import {
                user,
                chats,
                settings,
                showSettings,
                chatId,
                tags,
                folders as _folders,
                showSidebar,
                showSearch,
                mobile,
                showArchivedChats,
                pinnedChats,
                pinnedNotes,
                scrollPaginationEnabled,
                currentChatPage,
                temporaryChatEnabled,
                channels,
                socket,
                config,
                isApp,
                models,
                selectedFolder,
                WEBUI_NAME,
                sidebarWidth,
                activeChatIds
        } from '$lib/stores';
        import { onMount, getContext, tick, onDestroy } from 'svelte';

        const i18n = getContext('i18n');

        import {
                getChatList,
                getAllTags,
                getPinnedChatList,
                toggleChatPinnedStatusById,
                getChatById,
                updateChatFolderIdById,
                importChats,
                deleteAllChats,
                getChatListBySearchText
        } from '$lib/apis/chats';
        import { createNewFolder, getFolders, updateFolderParentIdById } from '$lib/apis/folders';
        import { createNewNote, getPinnedNoteList, toggleNotePinnedStatusById } from '$lib/apis/notes';
        import { updateUserSettings } from '$lib/apis/users';
        import { checkActiveChats } from '$lib/apis/tasks';
        import { createNoteHandler } from '$lib/components/notes/utils';
        import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';

        import ArchivedChatsModal from './ArchivedChatsModal.svelte';
        import UserMenu from './Sidebar/UserMenu.svelte';
        import ChatItem from './Sidebar/ChatItem.svelte';
        import Spinner from '../common/Spinner.svelte';
        import Loader from '../common/Loader.svelte';
        import Folder from '../common/Folder.svelte';
        import Tooltip from '../common/Tooltip.svelte';
        import Folders from './Sidebar/Folders.svelte';
        import { getChannels, createNewChannel } from '$lib/apis/channels';
        import ChannelModal from './Sidebar/ChannelModal.svelte';
        import ChannelItem from './Sidebar/ChannelItem.svelte';
        import PencilSquare from '../icons/PencilSquare.svelte';
        import Search from '../icons/Search.svelte';
        import SearchModal from './SearchModal.svelte';
        import FolderModal from './Sidebar/Folders/FolderModal.svelte';
        import Sidebar from '../icons/Sidebar.svelte';
        import PinnedModelList from './Sidebar/PinnedModelList.svelte';
        import Note from '../icons/Note.svelte';
        import Code from '../icons/Code.svelte';
        import Workspace from '../icons/Workspace.svelte';
        import { slide } from 'svelte/transition';
        import HotkeyHint from '../common/HotkeyHint.svelte';
        import UserAvatar from '../common/UserAvatar.svelte';

        const BREAKPOINT = 768;
        const DEFAULT_PINNED_ITEMS = ['notes', 'workspace'];

        let scrollTop = 0;

        let navElement;
        let shiftKey = false;

        let selectedChatId = null;
        let showCreateChannel = false;

        // Pagination variables
        let chatListLoading = false;
        let allChatsLoaded = false;

        let showCreateFolderModal = false;

        let pinnedModels = [];

        let showPinnedModels = false;
        let showPinnedNotes = false;
        let showChannels = false;
        let showFolders = false;

        let folders = {};
        let folderRegistry = {};

        let newFolderId = null;

        $: pinnedItems = $settings?.pinnedMenuItems ?? DEFAULT_PINNED_ITEMS;

        const isMenuItemVisible = (id) => {
                switch (id) {
                        case 'notes':
                                return (
                                        ($config?.features?.enable_notes ?? false) &&
                                        ($user?.role === 'admin' || ($user?.permissions?.features?.notes ?? true))
                                );
                        case 'workspace':
                                return (
                                        $user?.role === 'admin' ||
                                        $user?.permissions?.workspace?.models ||
                                        $user?.permissions?.workspace?.knowledge ||
                                        $user?.permissions?.workspace?.prompts ||
                                        $user?.permissions?.workspace?.tools ||
                                        $user?.permissions?.workspace?.skills
                                );
                        case 'automations':
                                return (
                                        $config?.features?.enable_automations &&
                                        ($user?.role === 'admin' || $user?.permissions?.features?.automations)
                                );
                        case 'calendar':
                                return (
                                        $config?.features?.enable_calendar &&
                                        ($user?.role === 'admin' || $user?.permissions?.features?.calendar)
                                );
                        case 'playground':
                                return $user?.role === 'admin';
                        default:
                                return false;
                }
        };

        const getMenuItemMeta = (id) => {
                const items = {
                        notes: { label: 'Notes', href: '/notes', iconType: 'note' },
                        workspace: { label: 'Workspace', href: '/workspace', iconType: 'workspace' },
                        automations: { label: 'Automations', href: '/automations', iconType: 'automations' },
                        calendar: { label: 'Calendar', href: '/calendar', iconType: 'calendar' },
                        playground: { label: 'Playground', href: '/playground', iconType: 'playground' }
                };
                return items[id];
        };

        const initPinnedMenuSortable = () => {
                const el = document.getElementById('pinned-menu-items-list');
                if (el && !$mobile) {
                        new Sortable(el, {
                                animation: 150,
                                onUpdate: async (event) => {
                                        const itemId = event.item.dataset.id;
                                        const newIndex = event.newIndex;
                                        const current = [...pinnedItems];
                                        const oldIndex = current.indexOf(itemId);
                                        current.splice(oldIndex, 1);
                                        current.splice(newIndex, 0, itemId);
                                        settings.set({ ...$settings, pinnedMenuItems: current });
                                        await updateUserSettings(localStorage.token, { ui: $settings });
                                }
                        });
                }
        };

        $: if ($selectedFolder) {
                initFolders();
        }

        const initFolders = async () => {
                if ($config?.features?.enable_folders === false) {
                        return;
                }

                const folderList = await getFolders(localStorage.token).catch((error) => {
                        return [];
                });
                _folders.set(folderList.sort((a, b) => b.updated_at - a.updated_at));

                folders = {};

                // First pass: Initialize all folder entries
                for (const folder of folderList) {
                        // Ensure folder is added to folders with its data
                        folders[folder.id] = { ...(folders[folder.id] || {}), ...folder };

                        if (newFolderId && folder.id === newFolderId) {
                                folders[folder.id].new = true;
                                newFolderId = null;
                        }
                }

                // Second pass: Tie child folders to their parents
                for (const folder of folderList) {
                        if (folder.parent_id) {
                                // Ensure the parent folder is initialized if it doesn't exist
                                if (!folders[folder.parent_id]) {
                                        folders[folder.parent_id] = {}; // Create a placeholder if not already present
                                }

                                // Initialize childrenIds array if it doesn't exist and add the current folder id
                                folders[folder.parent_id].childrenIds = folders[folder.parent_id].childrenIds
                                        ? [...folders[folder.parent_id].childrenIds, folder.id]
                                        : [folder.id];

                                // Sort the children by updated_at field
                                folders[folder.parent_id].childrenIds.sort((a, b) => {
                                        return folders[b].updated_at - folders[a].updated_at;
                                });
                        }
                }
        };

        const createFolder = async ({ name, data, parent_id }) => {
                name = name?.trim();
                if (!name) {
                        toast.error($i18n.t('Folder name cannot be empty.'));
                        return;
                }

                // Check for duplicate names in the same parent
                const siblings = Object.values(folders).filter((folder) => folder.parent_id === parent_id);
                if (siblings.find((folder) => folder.name.toLowerCase() === name.toLowerCase())) {
                        // If a folder with the same name already exists, append a number to the name
                        let i = 1;
                        while (
                                siblings.find((folder) => folder.name.toLowerCase() === `${name} ${i}`.toLowerCase())
                        ) {
                                i++;
                        }

                        name = `${name} ${i}`;
                }

                // Add a dummy folder to the list to show the user that the folder is being created
                const tempId = uuidv4();
                folders = {
                        ...folders,
                        [tempId]: {
                                id: tempId,
                                name: name,
                                parent_id: parent_id,
                                created_at: Date.now(),
                                updated_at: Date.now()
                        }
                };

                const res = await createNewFolder(localStorage.token, {
                        name,
                        data,
                        parent_id
                }).catch((error) => {
                        toast.error(`${error}`);
                        return null;
                });

                if (res) {
                        // newFolderId = res.id;
                        await initFolders();
                        showFolders = true;
                }
        };

        const initChannels = async () => {
                // default (none), group, dm type
                const res = await getChannels(localStorage.token).catch((error) => {
                        return null;
                });

                if (res) {
                        await channels.set(
                                res.sort(
                                        (a, b) =>
                                                ['', null, 'group', 'dm'].indexOf(a.type) - ['', null, 'group', 'dm'].indexOf(b.type)
                                )
                        );
                }
        };

        const initChatList = async () => {
                // Reset pagination variables
                console.log('initChatList');
                currentChatPage.set(1);
                allChatsLoaded = false;
                scrollPaginationEnabled.set(false);

                initFolders();
                await Promise.all([
                        await (async () => {
                                console.log('Init tags');
                                const _tags = await getAllTags(localStorage.token);
                                tags.set(_tags);
                        })(),
                        await (async () => {
                                console.log('Init pinned chats');
                                const _pinnedChats = await getPinnedChatList(localStorage.token);
                                pinnedChats.set(_pinnedChats);
                        })(),
                        await (async () => {
                                if (
                                        $config?.features?.enable_notes &&
                                        ($user?.role === 'admin' || ($user?.permissions?.features?.notes ?? true))
                                ) {
                                        console.log('Init pinned notes');
                                        const _pinnedNotes = await getPinnedNoteList(localStorage.token).catch(() => []);
                                        pinnedNotes.set(_pinnedNotes);
                                }
                        })(),
                        await (async () => {
                                console.log('Init chat list');
                                const _chats = await getChatList(localStorage.token, $currentChatPage);
                                await chats.set(_chats);
                        })()
                ]);

                // Enable pagination
                scrollPaginationEnabled.set(true);
        };

        const loadMoreChats = async () => {
                chatListLoading = true;

                currentChatPage.set($currentChatPage + 1);

                let newChatList = [];

                newChatList = await getChatList(localStorage.token, $currentChatPage);

                // once the bottom of the list has been reached (no results) there is no need to continue querying
                allChatsLoaded = newChatList.length === 0;
                const existingIds = new Set(($chats ?? []).map((c) => c.id));
                const uniqueNewChats = newChatList.filter((c) => !existingIds.has(c.id));
                await chats.set([...($chats ? $chats : []), ...uniqueNewChats]);

                chatListLoading = false;
        };

        const importChatHandler = async (items, pinned = false, folderId = null) => {
                console.log('importChatHandler', items, pinned, folderId);
                for (const item of items) {
                        console.log(item);
                        if (item.chat) {
                                await importChats(localStorage.token, [
                                        {
                                                chat: item.chat,
                                                meta: item?.meta ?? {},
                                                pinned: pinned,
                                                folder_id: folderId,
                                                created_at: item?.created_at ?? null,
                                                updated_at: item?.updated_at ?? null
                                        }
                                ]);
                        }
                }

                initChatList();
        };

        const inputFilesHandler = async (files) => {
                console.log(files);

                for (const file of files) {
                        const reader = new FileReader();
                        reader.onload = async (e) => {
                                const content = e.target.result;

                                try {
                                        const chatItems = JSON.parse(content);
                                        importChatHandler(chatItems);
                                } catch {
                                        toast.error($i18n.t(`Invalid file format.`));
                                }
                        };

                        reader.readAsText(file);
                }
        };

        const tagEventHandler = async (type, tagName, chatId) => {
                console.log(type, tagName, chatId);
                if (type === 'delete') {
                        initChatList();
                } else if (type === 'add') {
                        initChatList();
                }
        };

        let draggedOver = false;

        const onDragOver = (e) => {
                e.preventDefault();

                // Check if a file is being draggedOver.
                if (e.dataTransfer?.types?.includes('Files')) {
                        draggedOver = true;
                } else {
                        draggedOver = false;
                }
        };

        const onDragLeave = () => {
                draggedOver = false;
        };

        const onDrop = async (e) => {
                e.preventDefault();
                console.log(e); // Log the drop event

                // Perform file drop check and handle it accordingly
                if (e.dataTransfer?.files) {
                        const inputFiles = Array.from(e.dataTransfer?.files);

                        if (inputFiles && inputFiles.length > 0) {
                                console.log(inputFiles); // Log the dropped files
                                inputFilesHandler(inputFiles); // Handle the dropped files
                        }
                }

                draggedOver = false; // Reset draggedOver status after drop
        };

        let touchstart;
        let touchend;

        function checkDirection() {
                const screenWidth = window.innerWidth;
                const swipeDistance = Math.abs(touchend.screenX - touchstart.screenX);
                if (touchstart.clientX < 40 && swipeDistance >= screenWidth / 8) {
                        if (touchend.screenX < touchstart.screenX) {
                                showSidebar.set(false);
                        }
                        if (touchend.screenX > touchstart.screenX) {
                                showSidebar.set(true);
                        }
                }
        }

        const onTouchStart = (e) => {
                touchstart = e.changedTouches[0];
                console.log(touchstart.clientX);
        };

        const onTouchEnd = (e) => {
                touchend = e.changedTouches[0];
                checkDirection();
        };

        const onKeyDown = (e) => {
                if (e.key === 'Shift') {
                        shiftKey = true;
                }
        };

        const onKeyUp = (e) => {
                if (e.key === 'Shift') {
                        shiftKey = false;
                }
        };

        const onFocus = () => {};

        const onBlur = () => {
                shiftKey = false;
                selectedChatId = null;
        };

        const MIN_WIDTH = 220;
        const MAX_WIDTH = 480;

        let isResizing = false;

        let startWidth = 0;
        let startClientX = 0;

        const resizeStartHandler = (e: MouseEvent) => {
                if ($mobile) return;
                isResizing = true;

                startClientX = e.clientX;
                startWidth = $sidebarWidth ?? 260;

                document.body.style.userSelect = 'none';
        };

        const resizeEndHandler = () => {
                if (!isResizing) return;
                isResizing = false;

                document.body.style.userSelect = '';
                localStorage.setItem('sidebarWidth', String($sidebarWidth));
        };

        const resizeSidebarHandler = (endClientX) => {
                const dx = endClientX - startClientX;
                const newSidebarWidth = Math.min(MAX_WIDTH, Math.max(MIN_WIDTH, startWidth + dx));

                sidebarWidth.set(newSidebarWidth);
                document.documentElement.style.setProperty('--sidebar-width', `${newSidebarWidth}px`);
        };

        // Only animate the sidebar in/out (slide) on mobile, where it acts as an overlay.
        // On desktop the element stays mounted and animates its width instead, so we skip the slide.
        const sidebarTransition = (node, params) => {
                if ($mobile) {
                        return slide(node, { duration: 250, axis: 'x' });
                }
                return { duration: 0 };
        };


        onMount(async () => {
                try {
                        const width = Number(localStorage.getItem('sidebarWidth'));
                        if (!Number.isNaN(width) && width >= MIN_WIDTH && width <= MAX_WIDTH) {
                                sidebarWidth.set(width);
                        }
                } catch {}

                document.documentElement.style.setProperty('--sidebar-width', `${$sidebarWidth}px`);
                sidebarWidth.subscribe((w) => {
                        document.documentElement.style.setProperty('--sidebar-width', `${w}px`);
                });

                showSidebar.set(!$mobile ? localStorage.sidebar === 'true' : false);

                const unsubscribers = [
                        mobile.subscribe((value) => {
                                if ($showSidebar && value) {
                                        showSidebar.set(false);
                                }

                                if ($showSidebar && !value) {
                                        const navElement = document.getElementsByTagName('nav')[0];
                                        if (navElement) {
                                                navElement.style['-webkit-app-region'] = 'drag';
                                        }
                                }
                        }),
                        showSidebar.subscribe(async (value) => {
                                localStorage.sidebar = value;

                                // nav element is not available on the first render
                                const navElement = document.getElementsByTagName('nav')[0];

                                if (navElement) {
                                        if ($mobile) {
                                                if (!value) {
                                                        navElement.style['-webkit-app-region'] = 'drag';
                                                } else {
                                                        navElement.style['-webkit-app-region'] = 'no-drag';
                                                }
                                        } else {
                                                navElement.style['-webkit-app-region'] = 'drag';
                                        }
                                }

                                if (value) {
                                        // Only fetch channels if the feature is enabled and user has permission
                                        if (
                                                $config?.features?.enable_channels &&
                                                ($user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true))
                                        ) {
                                                await initChannels();
                                        }
                                        await initChatList();

                                        // Check which chats have active tasks
                                        const allChatIds = [...$chats.map((c) => c.id), ...$pinnedChats.map((c) => c.id)];
                                        if (allChatIds.length > 0) {
                                                try {
                                                        const res = await checkActiveChats(localStorage.token, allChatIds);
                                                        activeChatIds.set(new Set(res.active_chat_ids || []));
                                                } catch (e) {
                                                        console.debug('Failed to check active chats:', e);
                                                }
                                        }
                                }
                        }),
                        settings.subscribe((value) => {
                                if (pinnedModels != value?.pinnedModels ?? []) {
                                        pinnedModels = value?.pinnedModels ?? [];
                                        showPinnedModels = pinnedModels.length > 0;
                                }
                        })
                ];

                window.addEventListener('keydown', onKeyDown);
                window.addEventListener('keyup', onKeyUp);

                window.addEventListener('touchstart', onTouchStart);
                window.addEventListener('touchend', onTouchEnd);

                window.addEventListener('focus', onFocus);
                window.addEventListener('blur', onBlur);

                const dropZone = document.getElementById('sidebar');
                if (dropZone) {
                        dropZone.addEventListener('dragover', onDragOver);
                        dropZone.addEventListener('drop', onDrop);
                        dropZone.addEventListener('dragleave', onDragLeave);
                }

                const socketInstance = $socket;
                socketInstance?.on('events', chatActiveEventHandler);

                await tick();
                initPinnedMenuSortable();

                return () => {
                        unsubscribers.forEach((unsubscriber) => unsubscriber());

                        window.removeEventListener('keydown', onKeyDown);
                        window.removeEventListener('keyup', onKeyUp);

                        window.removeEventListener('touchstart', onTouchStart);
                        window.removeEventListener('touchend', onTouchEnd);

                        window.removeEventListener('focus', onFocus);
                        window.removeEventListener('blur', onBlur);

                        if (dropZone) {
                                dropZone.removeEventListener('dragover', onDragOver);
                                dropZone.removeEventListener('drop', onDrop);
                                dropZone.removeEventListener('dragleave', onDragLeave);
                        }

                        socketInstance?.off('events', chatActiveEventHandler);
                };
        });

        // Handler for chat events (defined outside onMount for proper cleanup)
        const chatActiveEventHandler = (event: {
                chat_id: string;
                message_id: string;
                data: { type: string; data: any };
        }) => {
                if (event.data?.type === 'chat:active') {
                        const { active } = event.data.data;
                        activeChatIds.update((ids) => {
                                const newSet = new Set(ids);
                                if (active) {
                                        newSet.add(event.chat_id);
                                } else {
                                        newSet.delete(event.chat_id);
                                }
                                return newSet;
                        });
                } else if (event.data?.type === 'chat:list') {
                        initChatList();
                }
        };

        const newChatHandler = async () => {
                selectedChatId = null;
                selectedFolder.set(null);

                if ($user?.role !== 'admin' && $user?.permissions?.chat?.temporary_enforced) {
                        await temporaryChatEnabled.set(true);
                } else {
                        await temporaryChatEnabled.set(false);
                }

                setTimeout(() => {
                        if ($mobile) {
                                showSidebar.set(false);
                        }
                }, 0);
        };

        const itemClickHandler = async () => {
                selectedChatId = null;
                chatId.set('');

                if ($mobile) {
                        showSidebar.set(false);
                }

                await tick();
        };

        const isWindows = /Windows/i.test(navigator.userAgent);
</script>

{#if !$mobile}
<ArchivedChatsModal
        bind:show={$showArchivedChats}
        onUpdate={async () => {
                await initChatList();
        }}
        onDelete={(id) => {
                if ($chatId === id) {
                        goto('/');
                        chatId.set('');
                }
        }}
/>
{/if}

<ChannelModal
        bind:show={showCreateChannel}
        onSubmit={async (payload: any) => {
                let { type, name, is_private, access_grants, group_ids, user_ids } = payload ?? {};
                name = name?.trim();

                if (type === 'dm') {
                        if (!user_ids || user_ids.length === 0) {
                                toast.error($i18n.t('Please select at least one user for Direct Message channel.'));
                                return;
                        }
                } else {
                        if (!name) {
                                toast.error($i18n.t('Channel name cannot be empty.'));
                                return;
                        }
                }

                const res = await createNewChannel(localStorage.token, {
                        type: type,
                        name: name,
                        is_private: is_private,
                        access_grants: access_grants,
                        group_ids: group_ids,
                        user_ids: user_ids
                }).catch((error) => {
                        toast.error(`${error}`);
                        return null;
                });

                if (res) {
                        $socket.emit('join-channels', { auth: { token: $user?.token } });
                        await initChannels();
                        showCreateChannel = false;
                        showChannels = true;
                        goto(`/channels/${res.id}`);
                }
        }}
/>

<FolderModal
        bind:show={showCreateFolderModal}
        onSubmit={async (folder) => {
                await createFolder(folder);
                showCreateFolderModal = false;
        }}
/>

<!-- svelte-ignore a11y-no-static-element-interactions -->

{#if $showSidebar}
        <div
                class=" {$isApp
                        ? ' ml-[4.5rem] md:ml-0'
                        : ''} hidden"
                on:mousedown={() => {
                        showSidebar.set(!$showSidebar);
                }}
        />
{/if}

<SearchModal
        bind:show={$showSearch}
        onClose={() => {
                if ($mobile) {
                        showSidebar.set(false);
                }
        }}
/>

<button
        id="sidebar-new-chat-button"
        class="hidden"
        on:click={() => {
                goto('/');
                newChatHandler();
        }}
/>

<svelte:window
        on:mousemove={(e) => {
                if (!isResizing) return;
                resizeSidebarHandler(e.clientX);
        }}
        on:mouseup={() => {
                resizeEndHandler();
        }}
/>

{#if !$mobile || $showSidebar}
        <div
                bind:this={navElement}
                id="sidebar"
                class="{$mobile ? 'h-screen max-h-[100svh]' : 'h-full'} select-none shrink-0 overflow-x-hidden text-gray-900 dark:text-gray-200 text-sm {$mobile
                        ? 'bg-[#f6f6f6] dark:bg-[#181818] fixed top-0 left-0 z-50'
                        : `${$showSidebar
                                        ? 'bg-[#f9f9f9] dark:bg-[#212121]'
                                        : 'bg-transparent hover:bg-[#f9f9f9]/30 dark:hover:bg-[#212121]/30 border-e-[0.5px] border-[#f9f9f9] dark:border-gray-850/30'} relative z-20 ${isResizing ? '' : 'transition-width duration-300 ease-in-out'}`} {$isApp
                        ? 'ml-[4.5rem] md:ml-0'
                        : ''}"
                style="width: {$mobile ? '100vw' : $showSidebar ? 'var(--sidebar-width)' : '3.25rem'};"
                transition:sidebarTransition
                data-state={$showSidebar}
        >
                <div class="flex flex-col h-full">
                        <div
                                class="w-full px-2 flex flex-col text-black dark:text-white h-full {$mobile ? 'bg-[#f6f6f6] dark:bg-[#181818]' : 'pt-[7px] pb-2 bg-[#f9f9f9] dark:bg-[#212121]'}"
				style={$mobile ? `padding-top:calc(var(--sat) + 7px);padding-bottom:calc(var(--sab) + 0.5rem)` : ''}
                        >
                <div class="flex flex-col">
                        <div class="pb-1.5">
                                <div class="flex items-center">
                                        <Tooltip
                                                content={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
                                                placement="right"
                                        >
                                                <button
                                                        class="flex-none flex rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition group {isWindows
                                                                ? 'cursor-pointer'
                                                                : 'cursor-[e-resize]'}"
                                                        aria-label={$showSidebar ? $i18n.t('Close Sidebar') : $i18n.t('Open Sidebar')}
                                                        on:click={() => showSidebar.set(!$showSidebar)}
                                                >
                                                        <div class=" self-center flex items-center justify-center size-9">
                                                        <svg
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                fill="currentColor"
                                                                fill-rule="evenodd"
                                                                viewBox="0 0 24 24"
                                                                class="sidebar-new-chat-icon size-5 text-gray-850 dark:text-white group-hover:hidden"
                                                                aria-hidden="true"
                                                        >
                                                                <path
                                                                        clip-rule="evenodd"
                                                                        d="M17.697 12c0 4.97-3.962 9-8.849 9C3.962 21 0 16.97 0 12s3.962-9 8.848-9c4.887 0 8.849 4.03 8.849 9zm-3.636 0c0 2.928-2.334 5.301-5.213 5.301-2.878 0-5.212-2.373-5.212-5.301S5.97 6.699 8.848 6.699c2.88 0 5.213 2.373 5.213 5.301z"
                                                                />
                                                                <path d="M24 3h-3.394v18H24V3z" />
                                                        </svg>

                                                        <svg
                                                                width="24"
                                                                height="24"
                                                                viewBox="0 0 24 24"
                                                                fill="currentColor"
                                                                xmlns="http://www.w3.org/2000/svg"
                                                                class="size-5 hidden group-hover:flex"
                                                                aria-hidden="true"
                                                        >
                                                                <path
                                                                        d="M8 5.4541C8 5.42548 8.00155 5.39716 8.00391 5.36914C7.55522 5.37527 7.18036 5.38745 6.85449 5.41406C6.32513 5.45732 5.99243 5.53344 5.74121 5.6416L5.6377 5.69043C5.14381 5.94215 4.73058 6.32494 4.44238 6.79492L4.32715 7.00098C4.19296 7.26434 4.10023 7.61261 4.05078 8.21777C4.00041 8.83458 4 9.62723 4 10.7637V13.2363C4 14.3728 4.00039 15.1654 4.05078 15.7822C4.10023 16.3871 4.19298 16.7347 4.32715 16.998L4.44238 17.2041C4.73056 17.6741 5.14377 18.0568 5.6377 18.3086L5.74121 18.3574C5.99244 18.4656 6.32506 18.5417 6.85449 18.585C7.17941 18.6115 7.55304 18.6228 8 18.6289V5.4541ZM22 13.2363C22 14.3396 22.001 15.2273 21.9424 15.9443C21.8903 16.5821 21.7876 17.1524 21.5605 17.6816L21.4551 17.9063C20.9758 18.8468 20.211 19.6115 19.2705 20.0908C18.6783 20.3925 18.0373 20.5186 17.3086 20.5781C16.5914 20.6367 15.7032 20.6357 14.5996 20.6357H9.40039C9.27572 20.6357 9.15341 20.6339 9.03418 20.6338C9.02282 20.6342 9.01146 20.6357 9 20.6357C8.98557 20.6357 8.97131 20.6334 8.95703 20.6328C8.05556 20.632 7.31 20.6287 6.69141 20.5781C6.05356 20.526 5.48347 20.4235 4.9541 20.1963L4.73047 20.0908C3.84834 19.6413 3.12017 18.9412 2.6377 18.0801L2.54492 17.9063C2.24315 17.3139 2.11717 16.6732 2.05762 15.9443C1.99905 15.2273 2 14.3396 2 13.2363V10.7637C2 9.66008 1.99903 8.77186 2.05762 8.05469C2.11716 7.32598 2.24327 6.68595 2.54492 6.09375L2.6377 5.91895C3.12017 5.05789 3.8484 4.35763 4.73047 3.9082L4.9541 3.80274C5.48344 3.57561 6.05359 3.47301 6.69141 3.4209C7.40857 3.36231 8.29681 3.36328 9.40039 3.36328H14.5996C15.7032 3.36328 16.5914 3.36231 17.3086 3.4209C18.0373 3.48044 18.6773 3.60656 19.2695 3.9082L19.4443 4.00195C20.3052 4.48442 21.0057 5.21184 21.4551 6.09375L21.5605 6.31738C21.7877 6.84672 21.8903 7.41688 21.9424 8.05469C22.001 8.77186 22 9.66008 22 10.7637V13.2363ZM10 18.6357H14.5996C15.7361 18.6357 16.5287 18.6353 17.1455 18.585C17.7507 18.5355 18.0989 18.4428 18.3623 18.3086L18.5684 18.1934C19.0383 17.9051 19.4211 17.492 19.6729 16.998L19.7217 16.8945C19.8298 16.6434 19.906 16.3112 19.9492 15.7822C19.9996 15.1654 20 14.3728 20 13.2363V10.7637C20 9.62722 19.9996 8.83458 19.9492 8.21777C19.906 7.68841 19.8299 7.35572 19.7217 7.10449L19.6729 7.00098C19.4211 6.50707 19.0383 6.09385 18.5684 5.80567L18.3623 5.69043C18.0989 5.55623 17.7507 5.46351 17.1455 5.41406C16.5287 5.36369 15.736 5.36328 14.5996 5.36328H9.99609C9.99879 5.39319 10 5.42349 10 5.4541V18.6357Z"
                                                                        fill="currentColor"
                                                                />
                                                        </svg>
                                                </div>
                                                </button>
                                        </Tooltip>
                                        <span class="self-center font-medium text-gray-850 dark:text-white font-primary pl-1 flex-1 truncate whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out {$showSidebar ? 'max-w-xs opacity-100' : 'max-w-0 opacity-0'}">{$WEBUI_NAME}</span>

                                        {#if $showSidebar}
                                                {#if $mobile && $user !== undefined && $user !== null}
                                                        <UserMenu
                                                                role={$user?.role}
                                                                profile={$config?.features?.enable_user_status ?? true}
                                                                showActiveUsers={false}
                                                                align="start"
                                                                on:show={(e) => {
                                                                        if (e.detail === 'archived-chat') {
                                                                                showArchivedChats.set(true);
                                                                        }
                                                                }}
                                                        >
                                                                <button
                                                                        class="flex-none flex rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition ml-auto"
                                                                        aria-label={$i18n.t('User menu')}
                                                                >
                                                                        <div class="self-center flex items-center justify-center size-9 relative">
                                                                                <UserAvatar name={$user?.name ?? ''} className="size-7" />
                                                                        </div>
                                                                </button>
                                                        </UserMenu>
                                                {/if}
                                                <button
                                                        class="flex-none flex rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition {$mobile ? '' : 'ml-auto'} {isWindows ? 'cursor-pointer' : 'cursor-[e-resize]'}"
                                                        aria-label={$i18n.t('Close Sidebar')}
                                                        on:click={() => showSidebar.set(false)}
                                                >
                                                        <div class="self-center flex items-center justify-center size-9">
                                                                <svg
                                                                        width="24"
                                                                        height="24"
                                                                        viewBox="0 0 24 24"
                                                                        fill="currentColor"
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        class="size-5 text-gray-850 dark:text-white"
                                                                        aria-hidden="true"
                                                                >
                                                                        <path d="M8 5.4541C8 5.42548 8.00155 5.39716 8.00391 5.36914C7.55522 5.37527 7.18036 5.38745 6.85449 5.41406C6.32513 5.45732 5.99243 5.53344 5.74121 5.6416L5.6377 5.69043C5.14381 5.94215 4.73058 6.32494 4.44238 6.79492L4.32715 7.00098C4.19296 7.26434 4.10023 7.61261 4.05078 8.21777C4.00041 8.83458 4 9.62723 4 10.7637V13.2363C4 14.3728 4.00039 15.1654 4.05078 15.7822C4.10023 16.3871 4.19298 16.7347 4.32715 16.998L4.44238 17.2041C4.73056 17.6741 5.14377 18.0568 5.6377 18.3086L5.74121 18.3574C5.99244 18.4656 6.32506 18.5417 6.85449 18.585C7.17941 18.6115 7.55304 18.6228 8 18.6289V5.4541ZM22 13.2363C22 14.3396 22.001 15.2273 21.9424 15.9443C21.8903 16.5821 21.7876 17.1524 21.5605 17.6816L21.4551 17.9063C20.9758 18.8468 20.211 19.6115 19.2705 20.0908C18.6783 20.3925 18.0373 20.5186 17.3086 20.5781C16.5914 20.6367 15.7032 20.6357 14.5996 20.6357H9.40039C9.27572 20.6357 9.15341 20.6339 9.03418 20.6338C9.02282 20.6342 9.01146 20.6357 9 20.6357C8.98557 20.6357 8.97131 20.6334 8.95703 20.6328C8.05556 20.632 7.31 20.6287 6.69141 20.5781C6.05356 20.526 5.48347 20.4235 4.9541 20.1963L4.73047 20.0908C3.84834 19.6413 3.12017 18.9412 2.6377 18.0801L2.54492 17.9063C2.24315 17.3139 2.11717 16.6732 2.05762 15.9443C1.99905 15.2273 2 14.3396 2 13.2363V10.7637C2 9.66008 1.99903 8.77186 2.05762 8.05469C2.11716 7.32598 2.24327 6.68595 2.54492 6.09375L2.6377 5.91895C3.12017 5.05789 3.8484 4.35763 4.73047 3.9082L4.9541 3.80274C5.48344 3.57561 6.05359 3.47301 6.69141 3.4209C7.40857 3.36231 8.29681 3.36328 9.40039 3.36328H14.5996C15.7032 3.36328 16.5914 3.36231 17.3086 3.4209C18.0373 3.48044 18.6773 3.60656 19.2695 3.9082L19.4443 4.00195C20.3052 4.48442 21.0057 5.21184 21.4551 6.09375L21.5605 6.31738C21.7877 6.84672 21.8903 7.41688 21.9424 8.05469C22.001 8.77186 22 9.66008 22 10.7637V13.2363ZM10 18.6357H14.5996C15.7361 18.6357 16.5287 18.6353 17.1455 18.585C17.7507 18.5355 18.0989 18.4428 18.3623 18.3086L18.5684 18.1934C19.0383 17.9051 19.4211 17.492 19.6729 16.998L19.7217 16.8945C19.8298 16.6434 19.906 16.3112 19.9492 15.7822C19.9996 15.1654 20 14.3728 20 13.2363V10.7637C20 9.62722 19.9996 8.83458 19.9492 8.21777C19.906 7.68841 19.8299 7.35572 19.7217 7.10449L19.6729 7.00098C19.4211 6.50707 19.0383 6.09385 18.5684 5.80567L18.3623 5.69043C18.0989 5.55623 17.7507 5.46351 17.1455 5.41406C16.5287 5.36369 15.736 5.36328 14.5996 5.36328H9.99609C9.99879 5.39319 10 5.42349 10 5.4541V18.6357Z" fill="currentColor" />
                                                                </svg>
                                                        </div>
                                                </button>
                                        {/if}
                                </div>
                        </div>

                        <div class="-mt-[0.5px]">
                                <div class="">
                                        <Tooltip content={$i18n.t('New Chat')} placement="right">
                                                <a
                                                        class=" cursor-pointer flex w-full rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition group"
                                                        href="/"
                                                        draggable="false"
                                                        on:click={async (e) => {
                                                                e.stopImmediatePropagation();
                                                                e.preventDefault();

                                                                goto('/');
                                                                newChatHandler();
                                                        }}
                                                        aria-label={$i18n.t('New Chat')}
                                                >
                                                        <div class=" flex-none self-center flex items-center justify-center size-9">
                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" class="size-5" xmlns="http://www.w3.org/2000/svg"><path d="M15.6729 3.91287C16.8918 2.69392 18.8682 2.69392 20.0871 3.91287C21.3061 5.13182 21.3061 7.10813 20.0871 8.32708L14.1499 14.2643C13.3849 15.0293 12.3925 15.5255 11.3215 15.6785L9.14142 15.9899C8.82983 16.0344 8.51546 15.9297 8.29289 15.7071C8.07033 15.4845 7.96554 15.1701 8.01005 14.8586L8.32149 12.6785C8.47449 11.6075 8.97072 10.615 9.7357 9.85006L15.6729 3.91287ZM18.6729 5.32708C18.235 4.88918 17.525 4.88918 17.0871 5.32708L11.1499 11.2643C10.6909 11.7233 10.3932 12.3187 10.3014 12.9613L10.1785 13.8215L11.0386 13.6986C11.6812 13.6068 12.2767 13.3091 12.7357 12.8501L18.6729 6.91287C19.1108 6.47497 19.1108 5.76499 18.6729 5.32708ZM11 3.99929C11.0004 4.55157 10.5531 4.99963 10.0008 5.00007C9.00227 5.00084 8.29769 5.00827 7.74651 5.06064C7.20685 5.11191 6.88488 5.20117 6.63803 5.32695C6.07354 5.61457 5.6146 6.07351 5.32698 6.63799C5.19279 6.90135 5.10062 7.24904 5.05118 7.8542C5.00078 8.47105 5 9.26336 5 10.4V13.6C5 14.7366 5.00078 15.5289 5.05118 16.1457C5.10062 16.7509 5.19279 17.0986 5.32698 17.3619C5.6146 17.9264 6.07354 18.3854 6.63803 18.673C6.90138 18.8072 7.24907 18.8993 7.85424 18.9488C8.47108 18.9992 9.26339 19 10.4 19H13.6C14.7366 19 15.5289 18.9992 16.1458 18.9488C16.7509 18.8993 17.0986 18.8072 17.362 18.673C17.9265 18.3854 18.3854 17.9264 18.673 17.3619C18.7988 17.1151 18.8881 16.7931 18.9393 16.2535C18.9917 15.7023 18.9991 14.9977 18.9999 13.9992C19.0003 13.4469 19.4484 12.9995 20.0007 13C20.553 13.0004 21.0003 13.4485 20.9999 14.0007C20.9991 14.9789 20.9932 15.7808 20.9304 16.4426C20.8664 17.116 20.7385 17.7136 20.455 18.2699C19.9757 19.2107 19.2108 19.9756 18.27 20.455C17.6777 20.7568 17.0375 20.8826 16.3086 20.9421C15.6008 21 14.7266 21 13.6428 21H10.3572C9.27339 21 8.39925 21 7.69138 20.9421C6.96253 20.8826 6.32234 20.7568 5.73005 20.455C4.78924 19.9756 4.02433 19.2107 3.54497 18.2699C3.24318 17.6776 3.11737 17.0374 3.05782 16.3086C2.99998 15.6007 2.99999 14.7266 3 13.6428V10.3572C2.99999 9.27337 2.99998 8.39922 3.05782 7.69134C3.11737 6.96249 3.24318 6.3223 3.54497 5.73001C4.02433 4.7892 4.78924 4.0243 5.73005 3.54493C6.28633 3.26149 6.88399 3.13358 7.55735 3.06961C8.21919 3.00673 9.02103 3.00083 9.99922 3.00007C10.5515 2.99964 10.9996 3.447 11 3.99929Z" fill="currentColor" /></svg>
                                                        </div>
                                                        <span class="self-center text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out {$showSidebar ? 'max-w-xs pr-3 opacity-100' : 'max-w-0 pr-0 opacity-0'}">{$i18n.t('New Chat')}</span>
                                                </a>
                                        </Tooltip>
                                </div>

                                <div>
                                        <Tooltip content={$i18n.t('Search')} placement="right">
                                                <button
                                                        class=" cursor-pointer flex w-full rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition group"
                                                        on:click={(e) => {
                                                                e.stopImmediatePropagation();
                                                                e.preventDefault();

                                                                showSearch.set(true);
                                                        }}
                                                        draggable="false"
                                                        aria-label={$i18n.t('Search')}
                                                >
                                                        <div class=" flex-none self-center flex items-center justify-center size-9">
                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="size-5"><path d="M10.875 4.5C7.35418 4.5 4.5 7.35418 4.5 10.875C4.5 14.3958 7.35418 17.25 10.875 17.25C14.3958 17.25 17.25 14.3958 17.25 10.875C17.25 7.35418 14.3958 4.5 10.875 4.5ZM2.5 10.875C2.5 6.24962 6.24962 2.5 10.875 2.5C15.5004 2.5 19.25 6.24962 19.25 10.875C19.25 12.8273 18.582 14.6236 17.462 16.0478L21.2071 19.7929C21.5976 20.1834 21.5976 20.8166 21.2071 21.2071C20.8166 21.5976 20.1834 21.5976 19.7929 21.2071L16.0478 17.462C14.6236 18.582 12.8273 19.25 10.875 19.25C6.24962 19.25 2.5 15.5004 2.5 10.875Z" fill="currentColor"/></svg>
                                                        </div>
                                                        <span class="self-center text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out {$showSidebar ? 'max-w-xs pr-3 opacity-100' : 'max-w-0 pr-0 opacity-0'}">{$i18n.t('Search')}</span>
                                                </button>
                                        </Tooltip>
                                </div>

                                {#each pinnedItems as itemId (itemId)}
                                        {@const meta = getMenuItemMeta(itemId)}
                                        {#if meta && isMenuItemVisible(itemId)}
                                                <div class="">
                                                        <Tooltip content={$i18n.t(meta.label)} placement="right">
                                                                <a
                                                                        class=" cursor-pointer flex w-full rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition group"
                                                                        href={meta.href}
                                                                        on:click={async (e) => {
                                                                                e.stopImmediatePropagation();
                                                                                e.preventDefault();
                                                                                goto(meta.href);
                                                                                itemClickHandler();
                                                                        }}
                                                                        draggable="false"
                                                                        aria-label={$i18n.t(meta.label)}
                                                                >
                                                                        <div class=" flex-none self-center flex items-center justify-center size-9">
                                                                                {#if itemId === 'notes'}
                                                                                        <Note className="size-5" />
                                                                                {:else if itemId === 'workspace'}
                                                                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="size-5"><path d="M6.75 4.5C5.50736 4.5 4.5 5.50736 4.5 6.75C4.5 7.99264 5.50736 9 6.75 9C7.99264 9 9 7.99264 9 6.75C9 5.50736 7.99264 4.5 6.75 4.5ZM2.5 6.75C2.5 4.40279 4.40279 2.5 6.75 2.5C9.09721 2.5 11 4.40279 11 6.75C11 9.09721 9.09721 11 6.75 11C4.40279 11 2.5 9.09721 2.5 6.75Z" fill="currentColor"/><path d="M17.25 4.5C16.0074 4.5 15 5.50736 15 6.75C15 7.99264 16.0074 9 17.25 9C18.4926 9 19.5 7.99264 19.5 6.75C19.5 5.50736 18.4926 4.5 17.25 4.5ZM13 6.75C13 4.40279 14.9028 2.5 17.25 2.5C19.5972 2.5 21.5 4.40279 21.5 6.75C21.5 9.09721 19.5972 11 17.25 11C14.9028 11 13 9.09721 13 6.75Z" fill="currentColor"/><path d="M6.75 15C5.50736 15 4.5 16.0074 4.5 17.25C4.5 18.4926 5.50736 19.5 6.75 19.5C7.99264 19.5 9 18.4926 9 17.25C9 16.0074 7.99264 15 6.75 15ZM2.5 17.25C2.5 14.9028 4.40279 13 6.75 13C9.09721 13 11 14.9028 11 17.25C11 19.5972 9.09721 21.5 6.75 21.5C4.40279 21.5 2.5 19.5972 2.5 17.25Z" fill="currentColor"/><path d="M17.25 13C17.8023 13 18.25 13.4477 18.25 14V16.25H20.5C21.0523 16.25 21.5 16.6977 21.5 17.25C21.5 17.8023 21.0523 18.25 20.5 18.25H18.25V20.5C18.25 21.0523 17.8023 21.5 17.25 21.5C16.6977 21.5 16.25 21.0523 16.25 20.5V18.25H14C13.4477 18.25 13 17.8023 13 17.25C13 16.6977 13.4477 16.25 14 16.25H16.25V14C16.25 13.4477 16.6977 13 17.25 13Z" fill="currentColor"/></svg>
                                                                                {:else if itemId === 'automations'}
                                                                                        <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke-width="1.5"
                                                                                                stroke="currentColor"
                                                                                                class="size-5"
                                                                                        >
                                                                                                <path
                                                                                                        stroke-linecap="round"
                                                                                                        stroke-linejoin="round"
                                                                                                        d="M12 6v6h4.5m4.5 0a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
                                                                                                />
                                                                                        </svg>
                                                                                {:else if itemId === 'calendar'}
                                                                                        <svg
                                                                                                xmlns="http://www.w3.org/2000/svg"
                                                                                                fill="none"
                                                                                                viewBox="0 0 24 24"
                                                                                                stroke-width="1.5"
                                                                                                stroke="currentColor"
                                                                                                class="size-5"
                                                                                        >
                                                                                                <path
                                                                                                        stroke-linecap="round"
                                                                                                        stroke-linejoin="round"
                                                                                                        d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 0 1 2.25-2.25h13.5A2.25 2.25 0 0 1 21 7.5v11.25m-18 0A2.25 2.25 0 0 0 5.25 21h13.5A2.25 2.25 0 0 0 21 18.75m-18 0v-7.5A2.25 2.25 0 0 1 5.25 9h13.5A2.25 2.25 0 0 1 21 11.25v7.5"
                                                                                                />
                                                                                        </svg>
                                                                                {:else if itemId === 'playground'}
                                                                                        <Code className="size-5" />
                                                                                {/if}
                                                                        </div>
                                                                        <span class="self-center text-sm text-gray-700 dark:text-gray-300 whitespace-nowrap overflow-hidden transition-all duration-300 ease-in-out {$showSidebar ? 'max-w-xs pr-3 opacity-100' : 'max-w-0 pr-0 opacity-0'}">{$i18n.t(meta.label)}</span>
                                                                </a>
                                                        </Tooltip>
                                                </div>
                                        {/if}
                                {/each}
                        </div>
                </div>

                        <div
                                class="relative flex flex-col flex-1 min-h-0 overflow-y-auto scrollbar-hidden pt-3 pb-3 transition-all duration-300 ease-in-out {$showSidebar || $mobile ? 'opacity-100' : 'opacity-0 pointer-events-none'}"
                                on:scroll={(e) => {
                                        if (e.target.scrollTop === 0) {
                                                scrollTop = 0;
                                        } else {
                                                scrollTop = e.target.scrollTop;
                                        }
                                }}
                        >


                                {#if ($models ?? []).length > 0 && (($settings?.pinnedModels ?? []).length > 0 || $config?.default_pinned_models)}
                                        <Folder
                                                id="sidebar-models"
                                                bind:open={showPinnedModels}
                                                className="px-2 mt-0.5"
                                                name={$i18n.t('Models')}
                                                chevron={false}
                                                dragAndDrop={false}
                                        >
                                                <PinnedModelList bind:selectedChatId {shiftKey} />
                                        </Folder>
                                {/if}

                                {#if ($config?.features?.enable_notes ?? false) && ($user?.role === 'admin' || ($user?.permissions?.features?.notes ?? true)) && $pinnedNotes.length > 0}
                                        <Folder
                                                id="sidebar-pinned-notes"
                                                bind:open={showPinnedNotes}
                                                className="px-2 mt-0.5"
                                                name={$i18n.t('Notes')}
                                                chevron={false}
                                                dragAndDrop={false}
                                                onAdd={async () => {
                                                        const note = await createNoteHandler('New Note');
                                                        if (note) {
                                                                goto(`/notes/${note.id}`);
                                                        }
                                                }}
                                                onAddLabel={$i18n.t('New Note')}
                                        >
                                                <div class="mt-0.5 pb-1.5">
                                                        {#each $pinnedNotes as note (note.id)}
                                                                <a
                                                                        class="w-full flex items-center gap-2.5 rounded-xl px-2.5 py-1.5 hover:bg-gray-100 dark:hover:bg-gray-900 transition group text-sm"
                                                                        href={`/notes/${note.id}`}
                                                                        on:click={() => {
                                                                                itemClickHandler();
                                                                        }}
                                                                        draggable="false"
                                                                >
                                                                        <div class="self-center">
                                                                                <Note className="size-4" strokeWidth="2" />
                                                                        </div>
                                                                        <div class="flex-1 text-ellipsis line-clamp-1">
                                                                                {note.title}
                                                                        </div>
                                                                        <button
                                                                                class="invisible group-hover:visible self-center p-0.5 hover:bg-gray-200 dark:hover:bg-gray-800 rounded-lg transition"
                                                                                on:click|preventDefault|stopPropagation={async () => {
                                                                                        await toggleNotePinnedStatusById(localStorage.token, note.id);
                                                                                        const _pinnedNotes = await getPinnedNoteList(localStorage.token).catch(
                                                                                                () => []
                                                                                        );
                                                                                        pinnedNotes.set(_pinnedNotes);
                                                                                }}
                                                                                aria-label={$i18n.t('Unpin')}
                                                                        >
                                                                                <svg
                                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                                        fill="none"
                                                                                        viewBox="0 0 24 24"
                                                                                        stroke-width="2"
                                                                                        stroke="currentColor"
                                                                                        class="size-3.5"
                                                                                >
                                                                                        <path
                                                                                                stroke-linecap="round"
                                                                                                stroke-linejoin="round"
                                                                                                d="M6 18 18 6M6 6l12 12"
                                                                                        />
                                                                                </svg>
                                                                        </button>
                                                                </a>
                                                        {/each}
                                                </div>
                                        </Folder>
                                {/if}

                                {#if $config?.features?.enable_channels && ($user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true))}
                                        <Folder
                                                id="sidebar-channels"
                                                bind:open={showChannels}
                                                className="px-2 mt-0.5"
                                                name={$i18n.t('Channels')}
                                                chevron={false}
                                                dragAndDrop={false}
                                                onAdd={$user?.role === 'admin' || ($user?.permissions?.features?.channels ?? true)
                                                        ? async () => {
                                                                        await tick();

                                                                        setTimeout(() => {
                                                                                showCreateChannel = true;
                                                                        }, 0);
                                                                }
                                                        : null}
                                                onAddLabel={$i18n.t('Create Channel')}
                                        >
                                                {#each $channels as channel, channelIdx (`${channel?.id}`)}
                                                        <ChannelItem
                                                                {channel}
                                                                onUpdate={async () => {
                                                                        await initChannels();
                                                                }}
                                                        />

                                                        {#if channelIdx < $channels.length - 1 && channel.type !== $channels[channelIdx + 1]?.type}<hr
                                                                        class=" border-gray-100/40 dark:border-gray-800/10 my-1.5 w-full"
                                                                />
                                                        {/if}
                                                {/each}
                                        </Folder>
                                {/if}

                                {#if $config?.features?.enable_folders && ($user?.role === 'admin' || ($user?.permissions?.features?.folders ?? true))}
                                        <Folder
                                                id="sidebar-folders"
                                                bind:open={showFolders}
                                                className="px-2 mt-0.5"
                                                name={$i18n.t('Folders')}
                                                chevron={false}
                                                onAdd={() => {
                                                        showCreateFolderModal = true;
                                                }}
                                                onAddLabel={$i18n.t('New Folder')}
                                                on:drop={async (e) => {
                                                        const { type, id, item } = e.detail;

                                                        if (type === 'folder') {
                                                                if (folders[id].parent_id === null) {
                                                                        return;
                                                                }

                                                                const res = await updateFolderParentIdById(localStorage.token, id, null).catch(
                                                                        (error) => {
                                                                                toast.error(`${error}`);
                                                                                return null;
                                                                        }
                                                                );

                                                                if (res) {
                                                                        await initFolders();
                                                                }
                                                        }
                                                }}
                                        >
                                                <Folders
                                                        bind:folderRegistry
                                                        {folders}
                                                        {shiftKey}
                                                        onDelete={(folderId) => {
                                                                selectedFolder.set(null);
                                                                initChatList();
                                                        }}
                                                        on:update={() => {
                                                                initChatList();
                                                        }}
                                                        on:import={(e) => {
                                                                const { folderId, items } = e.detail;
                                                                importChatHandler(items, false, folderId);
                                                        }}
                                                        on:change={async () => {
                                                                initChatList();
                                                        }}
                                                />
                                        </Folder>
                                {/if}

                                <Folder
                                        id="sidebar-chats"
                                        className="mt-0.5"
                                        name={$i18n.t('Chats')}
                                        chevron={false}
                                        on:change={async (e) => {
                                                selectedFolder.set(null);
                                        }}
                                        on:import={(e) => {
                                                importChatHandler(e.detail);
                                        }}
                                        on:drop={async (e) => {
                                                const { type, id, item } = e.detail;

                                                if (type === 'chat') {
                                                        let chat = await getChatById(localStorage.token, id).catch((error) => {
                                                                return null;
                                                        });
                                                        if (!chat && item) {
                                                                chat = await importChats(localStorage.token, [
                                                                        {
                                                                                chat: item.chat,
                                                                                meta: item?.meta ?? {},
                                                                                pinned: false,
                                                                                folder_id: null,
                                                                                created_at: item?.created_at ?? null,
                                                                                updated_at: item?.updated_at ?? null
                                                                        }
                                                                ]);
                                                        }

                                                        if (chat) {
                                                                console.log(chat);
                                                                if (chat.folder_id) {
                                                                        const res = await updateChatFolderIdById(localStorage.token, chat.id, null).catch(
                                                                                (error) => {
                                                                                        toast.error(`${error}`);
                                                                                        return null;
                                                                                }
                                                                        );

                                                                        folderRegistry[chat.folder_id]?.setFolderItems();
                                                                }

                                                                if (chat.pinned) {
                                                                        const res = await toggleChatPinnedStatusById(localStorage.token, chat.id);
                                                                }

                                                                initChatList();
                                                        }
                                                } else if (type === 'folder') {
                                                        if (folders[id].parent_id === null) {
                                                                return;
                                                        }

                                                        const res = await updateFolderParentIdById(localStorage.token, id, null).catch(
                                                                (error) => {
                                                                        toast.error(`${error}`);
                                                                        return null;
                                                                }
                                                        );

                                                        if (res) {
                                                                await initFolders();
                                                        }
                                                }
                                        }}
                                >
                                        {#if $pinnedChats.length > 0}
                                                <div class="mb-1">
                                                        <div class="flex flex-col space-y-1 rounded-xl">
                                                                <Folder
                                                                        id="sidebar-pinned-chats"
                                                                        buttonClassName=" text-gray-500"
                                                                        on:import={(e) => {
                                                                                importChatHandler(e.detail, true);
                                                                        }}
                                                                        on:drop={async (e) => {
                                                                                const { type, id, item } = e.detail;

                                                                                if (type === 'chat') {
                                                                                        let chat = await getChatById(localStorage.token, id).catch((error) => {
                                                                                                return null;
                                                                                        });
                                                                                        if (!chat && item) {
                                                                                                chat = await importChats(localStorage.token, [
                                                                                                        {
                                                                                                                chat: item.chat,
                                                                                                                meta: item?.meta ?? {},
                                                                                                                pinned: false,
                                                                                                                folder_id: null,
                                                                                                                created_at: item?.created_at ?? null,
                                                                                                                updated_at: item?.updated_at ?? null
                                                                                                        }
                                                                                                ]);
                                                                                        }

                                                                                        if (chat) {
                                                                                                console.log(chat);
                                                                                                if (chat.folder_id) {
                                                                                                        const res = await updateChatFolderIdById(
                                                                                                                localStorage.token,
                                                                                                                chat.id,
                                                                                                                null
                                                                                                        ).catch((error) => {
                                                                                                                toast.error(`${error}`);
                                                                                                                return null;
                                                                                                        });
                                                                                                }

                                                                                                if (!chat.pinned) {
                                                                                                        const res = await toggleChatPinnedStatusById(localStorage.token, chat.id);
                                                                                                }

                                                                                                initChatList();
                                                                                        }
                                                                                }
                                                                        }}
                                                                        name={$i18n.t('Pinned')}
                                                                >
                                                                        <div
                                                                                class="ml-3 pl-1 mt-[1px] flex flex-col overflow-y-auto scrollbar-hidden border-s border-gray-100 dark:border-gray-900 text-gray-900 dark:text-gray-200"
                                                                        >
                                                                                {#each $pinnedChats as chat, idx (`pinned-chat-${chat?.id ?? idx}`)}
                                                                                        <ChatItem
                                                                                                className=""
                                                                                                id={chat.id}
                                                                                                title={chat.title}
                                                                                                createdAt={chat.created_at}
                                                                                                updatedAt={chat.updated_at}
                                                                                                lastReadAt={chat.last_read_at}
                                                                                                {shiftKey}
                                                                                                selected={selectedChatId === chat.id}
                                                                                                on:select={() => {
                                                                                                        selectedChatId = chat.id;
                                                                                                }}
                                                                                                on:unselect={() => {
                                                                                                        selectedChatId = null;
                                                                                                }}
                                                                                                on:change={async () => {
                                                                                                        initChatList();
                                                                                                }}
                                                                                                on:tag={(e) => {
                                                                                                        const { type, name } = e.detail;
                                                                                                        tagEventHandler(type, name, chat.id);
                                                                                                }}
                                                                                        />
                                                                                {/each}
                                                                        </div>
                                                                </Folder>
                                                        </div>
                                                </div>
                                        {/if}

                                        <div class=" flex-1 flex flex-col overflow-y-auto scrollbar-hidden">
                                                <div class="pt-1.5">
                                                        {#if $chats}
                                                                {#each $chats as chat, idx (`chat-${chat?.id ?? idx}`)}
                                                                        {#if idx === 0 || (idx > 0 && chat.time_range !== $chats[idx - 1].time_range)}
                                                                                <div
                                                                                        class="w-full pl-2.5 text-xs text-gray-500 dark:text-gray-500 font-medium {idx ===
                                                                                        0
                                                                                                ? ''
                                                                                                : 'pt-5'} pb-1.5"
                                                                                >
                                                                                        {$i18n.t(chat.time_range)}
                                                                                        <!-- localisation keys for time_range to be recognized from the i18next parser (so they don't get automatically removed):
                                                        {$i18n.t('Today')}
                                                        {$i18n.t('Yesterday')}
                                                        {$i18n.t('Previous 7 days')}
                                                        {$i18n.t('Previous 30 days')}
                                                        {$i18n.t('January')}
                                                        {$i18n.t('February')}
                                                        {$i18n.t('March')}
                                                        {$i18n.t('April')}
                                                        {$i18n.t('May')}
                                                        {$i18n.t('June')}
                                                        {$i18n.t('July')}
                                                        {$i18n.t('August')}
                                                        {$i18n.t('September')}
                                                        {$i18n.t('October')}
                                                        {$i18n.t('November')}
                                                        {$i18n.t('December')}
                                                        -->
                                                                                </div>
                                                                        {/if}

                                                                        <ChatItem
                                                                                className=""
                                                                                id={chat.id}
                                                                                title={chat.title}
                                                                                createdAt={chat.created_at}
                                                                                updatedAt={chat.updated_at}
                                                                                lastReadAt={chat.last_read_at}
                                                                                {shiftKey}
                                                                                selected={selectedChatId === chat.id}
                                                                                on:select={() => {
                                                                                        selectedChatId = chat.id;
                                                                                }}
                                                                                on:unselect={() => {
                                                                                        selectedChatId = null;
                                                                                }}
                                                                                on:change={async () => {
                                                                                        initChatList();
                                                                                }}
                                                                                on:tag={(e) => {
                                                                                        const { type, name } = e.detail;
                                                                                        tagEventHandler(type, name, chat.id);
                                                                                }}
                                                                        />
                                                                {/each}

                                                                {#if $scrollPaginationEnabled && !allChatsLoaded}
                                                                        <Loader
                                                                                on:visible={(e) => {
                                                                                        if (!chatListLoading) {
                                                                                                loadMoreChats();
                                                                                        }
                                                                                }}
                                                                        >
                                                                                <div
                                                                                        class="w-full flex justify-center py-1 text-xs animate-pulse items-center gap-2"
                                                                                >
                                                                                        <Spinner className=" size-4" />
                                                                                        <div class=" ">{$i18n.t('Loading...')}</div>
                                                                                </div>
                                                                        </Loader>
                                                                {/if}
                                                        {:else}
                                                                <div
                                                                        class="w-full flex justify-center py-1 text-xs animate-pulse items-center gap-2"
                                                                >
                                                                        <Spinner className=" size-4" />
                                                                        <div class=" ">{$i18n.t('Loading...')}</div>
                                                                </div>
                                                        {/if}
                                                </div>
                                        </div>
                                </Folder>
                        </div>

                <div class="mt-auto">
                        <div>
                                <div class=" py-2 flex items-center">
                                        {#if $user !== undefined && $user !== null}
                                                <UserMenu
                                                        role={$user?.role}
                                                        profile={$config?.features?.enable_user_status ?? true}
                                                        showActiveUsers={false}
                                                        on:show={(e) => {
                                                                if (e.detail === 'archived-chat') {
                                                                        showArchivedChats.set(true);
                                                                }
                                                        }}
                                                >
                                                        <div
                                                                class="cursor-pointer flex items-center gap-2.5 rounded-xl hover:bg-gray-100 dark:hover:bg-gray-850 transition group w-full px-1 py-1"
                                                        >
                                                                <div class="self-center relative flex-none">
                                                                        <UserAvatar name={$user?.name ?? ''} className="size-7" />

                                                                </div>

                                                                <div class="flex flex-col min-w-0 transition-all duration-300 ease-in-out overflow-hidden {$showSidebar ? 'max-w-xs opacity-100' : 'max-w-0 opacity-0'}">
                                                                        <span class="text-sm font-medium text-gray-800 dark:text-gray-100 truncate leading-tight">{$user?.name ?? ''}</span>
                                                                        <span class="text-xs text-gray-500 dark:text-gray-400 truncate leading-tight">{$user?.email ?? ''}</span>
                                                                </div>
                                                        </div>
                                                </UserMenu>
                                        {/if}
                        </div>
                </div>
        </div>
                        </div>
                </div>
        </div>

        {#if $showSidebar && !$mobile}
                <div
                        class="relative flex items-center justify-center group border-l border-gray-50 dark:border-gray-850/30 hover:border-gray-200 dark:hover:border-gray-800 transition z-20"
                        id="sidebar-resizer"
                        on:mousedown={resizeStartHandler}
                        role="separator"
                >
                        <div
                                class=" absolute -left-1.5 -right-1.5 -top-0 -bottom-0 z-20 cursor-col-resize bg-transparent"
                        />
                </div>
        {/if}

        <!-- {$i18n.t('New Folder')} -->
        <!-- {$i18n.t('Pinned')} -->
{/if}
