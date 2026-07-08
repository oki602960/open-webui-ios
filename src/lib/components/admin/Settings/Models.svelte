<script lang="ts">
        import { marked } from 'marked';
        import fileSaver from 'file-saver';
        const { saveAs } = fileSaver;

        import { onMount, getContext, tick } from 'svelte';
        const i18n = getContext('i18n');

        import { WEBUI_NAME, config, mobile, models as _models, settings, user } from '$lib/stores';
        import {
                createNewModel,
                deleteAllModels,
                getBaseModels,
                toggleModelById,
                updateModelById,
                importModels
        } from '$lib/apis/models';
        import { copyToClipboard } from '$lib/utils';
        import { page } from '$app/stores';
        import { updateUserSettings } from '$lib/apis/users';

        import { getModels } from '$lib/apis';
        import Search from '$lib/components/icons/Search.svelte';
        import Tooltip from '$lib/components/common/Tooltip.svelte';
        import Switch from '$lib/components/common/Switch.svelte';
        import Spinner from '$lib/components/common/Spinner.svelte';
        import XMark from '$lib/components/icons/XMark.svelte';

        import ModelEditor from '$lib/components/workspace/Models/ModelEditor.svelte';
        import { toast } from 'svelte-sonner';
        import Badge from '$lib/components/common/Badge.svelte';
        import ConfirmDialog from '$lib/components/common/ConfirmDialog.svelte';
        import Cog6 from '$lib/components/icons/Cog6.svelte';
        import ModelSettingsModal from './Models/ModelSettingsModal.svelte';
        import Wrench from '$lib/components/icons/Wrench.svelte';
        import Download from '$lib/components/icons/Download.svelte';
        import ManageModelsModal from './Models/ManageModelsModal.svelte';
        import ModelMenu from '$lib/components/admin/Settings/Models/ModelMenu.svelte';
        import EllipsisHorizontal from '$lib/components/icons/EllipsisHorizontal.svelte';
        import EyeSlash from '$lib/components/icons/EyeSlash.svelte';
        import Eye from '$lib/components/icons/Eye.svelte';
        import CheckCircle from '$lib/components/icons/CheckCircle.svelte';
        import Minus from '$lib/components/icons/Minus.svelte';
        import { WEBUI_API_BASE_URL, WEBUI_BASE_URL } from '$lib/constants';
        import { goto } from '$app/navigation';

        import Dropdown from '$lib/components/common/Dropdown.svelte';
        import AdminViewSelector from './Models/AdminViewSelector.svelte';
        import Pagination from '$lib/components/common/Pagination.svelte';

        let shiftKey = false;

        let modelsImportInProgress = false;
        let importFiles;
        let modelsImportInputElement: HTMLInputElement;

        let models = null;

        let workspaceModels = null;
        let baseModels = null;

        let filteredModels = [];
        let selectedModelId = null;

        let showConfigModal = false;
        let showManageModal = false;

        let viewOption = ''; // '' = All, 'enabled', 'disabled', 'visible', 'hidden'

        const perPage = 30;
        let currentPage = 1;

        const isPublicModel = (model) => {
                return (model?.access_grants ?? []).some(
                        (g) => g.principal_type === 'user' && g.principal_id === '*' && g.permission === 'read'
                );
        };

        $: if (models) {
                filteredModels = models
                        .filter((m) => searchValue === '' || m.name.toLowerCase().includes(searchValue.toLowerCase()))
                        .filter((m) => {
                                if (viewOption === 'enabled') return m?.is_active ?? true;
                                if (viewOption === 'disabled') return !(m?.is_active ?? true);
                                if (viewOption === 'visible') return !(m?.meta?.hidden ?? false);
                                if (viewOption === 'hidden') return m?.meta?.hidden === true;
                                if (viewOption === 'public') return isPublicModel(m);
                                if (viewOption === 'private') return !isPublicModel(m);
                                return true; // All
                        })
                        .sort((a, b) => {
                                return (a?.name ?? a?.id ?? '').localeCompare(b?.name ?? b?.id ?? '');
                        });
        }

        let searchValue = '';

        $: if (searchValue || viewOption !== undefined) {
                currentPage = 1;
        }

        const enableAllHandler = async () => {
                const modelsToEnable = filteredModels.filter((m) => !(m.is_active ?? true));
                // Optimistic UI update
                modelsToEnable.forEach((m) => (m.is_active = true));
                models = models;
                // Sync with server
                await Promise.all(
                        modelsToEnable.map((model) => upsertModelHandler(model, { is_active: true }, false))
                );

                await tick();
                await init();
        };

        const disableAllHandler = async () => {
                const modelsToDisable = filteredModels.filter((m) => m.is_active ?? true);
                // Optimistic UI update
                modelsToDisable.forEach((m) => (m.is_active = false));
                models = models;
                // Sync with server
                await Promise.all(
                        modelsToDisable.map((model) => upsertModelHandler(model, { is_active: false }, false))
                );

                await tick();
                await init();
        };

        const showAllHandler = async () => {
                const modelsToShow = filteredModels.filter((m) => m?.meta?.hidden === true);
                // Optimistic UI update
                modelsToShow.forEach((m) => {
                        m.meta = { ...m.meta, hidden: false };
                });
                models = models;
                // Sync with server
                await Promise.all(
                        modelsToShow.map((model) =>
                                upsertModelHandler(model, { meta: { ...model.meta, hidden: false } }, false)
                        )
                );

                toast.success($i18n.t('All models are now visible'));
                await tick();
                await init();
        };

        const hideAllHandler = async () => {
                const modelsToHide = filteredModels.filter((m) => !(m?.meta?.hidden ?? false));
                // Optimistic UI update
                modelsToHide.forEach((m) => {
                        m.meta = { ...m.meta, hidden: true };
                });
                models = models;
                // Sync with server
                await Promise.all(
                        modelsToHide.map((model) =>
                                upsertModelHandler(model, { meta: { ...model.meta, hidden: true } }, false)
                        )
                );

                toast.success($i18n.t('All models are now hidden'));
                await tick();
                await init();
        };

        const downloadModels = async (models) => {
                let blob = new Blob([JSON.stringify(models)], {
                        type: 'application/json'
                });
                saveAs(blob, `models-export-${Date.now()}.json`);
        };

        const init = async () => {
                models = null;

                workspaceModels = await getBaseModels(localStorage.token);
                baseModels = await getModels(localStorage.token, null, true);

                models = baseModels.map((m) => {
                        const workspaceModel = workspaceModels.find((wm) => wm.id === m.id);

                        if (workspaceModel) {
                                return {
                                        ...m,
                                        ...workspaceModel
                                };
                        } else {
                                return {
                                        ...m,
                                        id: m.id,
                                        name: m.name,

                                        is_active: true
                                };
                        }
                });

                _models.set(
                        await getModels(
                                localStorage.token,
                                $config?.features?.enable_direct_connections && ($settings?.directConnections ?? null)
                        )
                );
        };

        const upsertModelHandler = async (model, overrides = {}, showToast = true) => {
                model = { ...model, base_model_id: null, ...overrides };

                if (workspaceModels.find((m) => m.id === model.id)) {
                        const res = await updateModelById(localStorage.token, model.id, model).catch((error) => {
                                return null;
                        });

                        if (res && showToast) {
                                toast.success($i18n.t('Model updated successfully'));
                        }
                } else {
                        const res = await createNewModel(localStorage.token, {
                                meta: {},
                                id: model.id,
                                name: model.name,
                                base_model_id: null,
                                params: {},
                                access_grants: [],
                                ...model
                        }).catch((error) => {
                                return null;
                        });

                        if (res && showToast) {
                                toast.success($i18n.t('Model updated successfully'));
                                await init();
                        }
                }
        };

        const toggleModelHandler = async (model) => {
                if (!Object.keys(model).includes('base_model_id')) {
                        await createNewModel(localStorage.token, {
                                id: model.id,
                                name: model.name,
                                base_model_id: null,
                                meta: {},
                                params: {},
                                access_grants: [],
                                is_active: model.is_active
                        }).catch((error) => {
                                return null;
                        });
                } else {
                        await toggleModelById(localStorage.token, model.id);
                }

                // await init();
                _models.set(
                        await getModels(
                                localStorage.token,
                                $config?.features?.enable_direct_connections && ($settings?.directConnections ?? null)
                        )
                );
        };

        const hideModelHandler = async (model) => {
                model.meta = {
                        ...model.meta,
                        hidden: !(model?.meta?.hidden ?? false)
                };

                console.debug(model);

                upsertModelHandler(model, { meta: model.meta }, false);

                toast.success(
                        model.meta.hidden
                                ? $i18n.t(`Model {{name}} is now hidden`, {
                                                name: model.id
                                        })
                                : $i18n.t(`Model {{name}} is now visible`, {
                                                name: model.id
                                        })
                );
        };

        const copyLinkHandler = async (model) => {
                const baseUrl = window.location.origin;
                const res = await copyToClipboard(`${baseUrl}/?model=${encodeURIComponent(model.id)}`);

                if (res) {
                        toast.success($i18n.t('Copied link to clipboard'));
                } else {
                        toast.error($i18n.t('Failed to copy link'));
                }
        };

        const cloneHandler = async (model) => {
                sessionStorage.model = JSON.stringify({
                        ...model,
                        base_model_id: model.id,
                        id: `${model.id}-clone`,
                        name: `${model.name} (Clone)`
                });
                goto('/workspace/models/create');
        };

        const exportModelHandler = async (model) => {
                let blob = new Blob([JSON.stringify([model])], {
                        type: 'application/json'
                });
                saveAs(blob, `${model.id}-${Date.now()}.json`);
        };

        const pinModelHandler = async (modelId) => {
                let pinnedModels = $settings?.pinnedModels ?? [];

                if (pinnedModels.includes(modelId)) {
                        pinnedModels = pinnedModels.filter((id) => id !== modelId);
                } else {
                        pinnedModels = [...new Set([...pinnedModels, modelId])];
                }

                settings.set({ ...$settings, pinnedModels: pinnedModels });
                await updateUserSettings(localStorage.token, { ui: $settings });
        };

        onMount(async () => {
                await init();
                const id = $page.url.searchParams.get('id');

                if (id) {
                        selectedModelId = id;
                }

                const onKeyDown = (event) => {
                        if (event.key === 'Shift') {
                                shiftKey = true;
                        }
                };

                const onKeyUp = (event) => {
                        if (event.key === 'Shift') {
                                shiftKey = false;
                        }
                };

                const onBlur = () => {
                        shiftKey = false;
                };

                window.addEventListener('keydown', onKeyDown);
                window.addEventListener('keyup', onKeyUp);
                window.addEventListener('blur-sm', onBlur);

                return () => {
                        window.removeEventListener('keydown', onKeyDown);
                        window.removeEventListener('keyup', onKeyUp);
                        window.removeEventListener('blur-sm', onBlur);
                };
        });
</script>

<ModelSettingsModal bind:show={showConfigModal} initHandler={init} />
<ManageModelsModal bind:show={showManageModal} />

{#if models !== null}
        {#if selectedModelId === null}
                <div class="flex flex-col gap-1 mt-1.5 mb-2">
                        <div class="flex justify-between items-center">
                                <div class="flex items-center md:self-center text-xl font-medium px-0.5 gap-2 shrink-0">
                                        <div>
                                                {$i18n.t('Models')}
                                        </div>

                                        <div class="text-lg font-medium text-gray-500 dark:text-gray-500">
                                                {filteredModels.length}
                                        </div>
                                </div>

                                <div class="flex w-full justify-end gap-1.5">
                                        {#if $user?.role === 'admin'}
                                                <input
                                                        id="models-import-input"
                                                        bind:this={modelsImportInputElement}
                                                        bind:files={importFiles}
                                                        type="file"
                                                        accept=".json"
                                                        hidden
                                                        on:change={() => {
                                                                if (importFiles.length > 0) {
                                                                        const reader = new FileReader();
                                                                        reader.onload = async (event) => {
                                                                                modelsImportInProgress = true;

                                                                                try {
                                                                                        const models = JSON.parse(String(event.target.result));
                                                                                        const res = await importModels(localStorage.token, models);

                                                                                        if (res) {
                                                                                                toast.success($i18n.t('Models imported successfully'));
                                                                                                await init();
                                                                                        } else {
                                                                                                toast.error($i18n.t('Failed to import models'));
                                                                                        }
                                                                                } catch (e) {
                                                                                        toast.error(e?.detail ?? $i18n.t('Invalid JSON file'));
                                                                                        console.error(e);
                                                                                }

                                                                                modelsImportInProgress = false;
                                                                        };
                                                                        reader.readAsText(importFiles[0]);
                                                                }
                                                        }}
                                                />

                                                <button
                                                        class="flex text-xs items-center space-x-1 px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-850 dark:hover:bg-gray-800 dark:text-gray-200 transition"
                                                        disabled={modelsImportInProgress}
                                                        on:click={() => {
                                                                modelsImportInputElement.click();
                                                        }}
                                                >
                                                        {#if modelsImportInProgress}
                                                                <Spinner className="size-3" />
                                                        {/if}
                                                        <div class=" self-center font-medium line-clamp-1">
                                                                {$i18n.t('Import')}
                                                        </div>
                                                </button>

                                                <button
                                                        class="flex text-xs items-center space-x-1 px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-850 dark:hover:bg-gray-800 dark:text-gray-200 transition"
                                                        on:click={async () => {
                                                                downloadModels(models);
                                                        }}
                                                >
                                                        <div class=" self-center font-medium line-clamp-1">
                                                                {$i18n.t('Export')}
                                                        </div>
                                                </button>
                                        {/if}

                                        <button
                                                class="flex text-xs items-center space-x-1 px-3 py-1.5 rounded-xl bg-gray-50 hover:bg-gray-100 dark:bg-gray-850 dark:hover:bg-gray-800 dark:text-gray-200 transition"
                                                type="button"
                                                on:click={() => {
                                                        showManageModal = true;
                                                }}
                                        >
                                                <div class=" self-center font-medium line-clamp-1">
                                                        {$i18n.t('Manage')}
                                                </div>
                                        </button>

                                        <button
                                                class="flex text-xs items-center space-x-1 px-3 py-1.5 rounded-xl bg-black hover:bg-gray-900 text-white dark:bg-white dark:hover:bg-gray-100 dark:text-black transition font-medium"
                                                type="button"
                                                on:click={() => {
                                                        showConfigModal = true;
                                                }}
                                        >
                                                <div class=" self-center font-medium line-clamp-1">
                                                        {$i18n.t('Settings')}
                                                </div>
                                        </button>
                                </div>
                        </div>
                </div>

                <div
                        class="py-2 bg-white dark:bg-gray-900 rounded-3xl border border-gray-100/30 dark:border-gray-850/30"
                >
                        <div class="px-3.5 flex flex-1 items-center w-full space-x-2 py-0.5 pb-2">
                                <div class="flex flex-1 items-center">
                                        <div class=" self-center ml-1 mr-3">
                                                <Search className="size-3.5" />
                                        </div>
                                        <input
                                                class=" w-full text-sm py-1 rounded-r-xl outline-hidden bg-transparent"
                                                bind:value={searchValue}
                                                placeholder={$i18n.t('Search Models')}
                                        />
                                        {#if searchValue}
                                                <div class="self-center pl-1.5 translate-y-[0.5px] rounded-l-xl bg-transparent">
                                                        <button
                                                                class="p-0.5 rounded-full hover:bg-gray-100 dark:hover:bg-gray-900 transition"
                                                                on:click={() => {
                                                                        searchValue = '';
                                                                }}
                                                        >
                                                                <XMark className="size-3" strokeWidth="2" />
                                                        </button>
                                                </div>
                                        {/if}
                                </div>
                        </div>

                        <div class="px-3 flex w-full items-center bg-transparent overflow-x-auto scrollbar-none">
                                <div
                                        class="flex gap-0.5 w-fit text-center text-sm rounded-full bg-transparent whitespace-nowrap"
                                >
                                        <AdminViewSelector bind:value={viewOption} />
                                </div>

                                <div class="flex-1"></div>

                                <Dropdown>
                                        <Tooltip content={$i18n.t('Actions')}>
                                                <button
                                                        class="p-1 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-800 transition"
                                                        type="button"
                                                >
                                                        <EllipsisHorizontal className="size-4" />
                                                </button>
                                        </Tooltip>

                                        <div slot="content">
                                                <div
                                                        class="w-[170px] rounded-xl p-1 border border-gray-100 dark:border-gray-800 z-50 bg-white dark:bg-gray-850 dark:text-white shadow-sm"
                                                >
                                                        <button
                                                                class="select-none flex w-full gap-2 items-center px-3 py-1.5 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md"
                                                                type="button"
                                                                on:click={() => {
                                                                        enableAllHandler();
                                                                }}
                                                        >
                                                                <CheckCircle className="size-4" />
                                                                <div class="flex items-center">{$i18n.t('Enable All')}</div>
                                                        </button>

                                                        <button
                                                                class="select-none flex w-full gap-2 items-center px-3 py-1.5 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md"
                                                                type="button"
                                                                on:click={() => {
                                                                        disableAllHandler();
                                                                }}
                                                        >
                                                                <Minus className="size-4" />
                                                                <div class="flex items-center">{$i18n.t('Disable All')}</div>
                                                        </button>

                                                        <hr class="border-gray-100 dark:border-gray-800 my-1" />

                                                        <button
                                                                class="select-none flex w-full gap-2 items-center px-3 py-1.5 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md"
                                                                type="button"
                                                                on:click={() => {
                                                                        showAllHandler();
                                                                }}
                                                        >
                                                                <Eye className="size-4" />
                                                                <div class="flex items-center">{$i18n.t('Show All')}</div>
                                                        </button>

                                                        <button
                                                                class="select-none flex w-full gap-2 items-center px-3 py-1.5 text-sm font-medium cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-800 rounded-md"
                                                                type="button"
                                                                on:click={() => {
                                                                        hideAllHandler();
                                                                }}
                                                        >
                                                                <EyeSlash className="size-4" />
                                                                <div class="flex items-center">{$i18n.t('Hide All')}</div>
                                                        </button>
                                                </div>
                                        </div>
                                </Dropdown>
                        </div>

                        <div class="px-3 my-2" id="model-list">
                                {#if filteredModels.length > 0}
                                        {#each filteredModels.slice((currentPage - 1) * perPage, currentPage * perPage) as model, modelIdx (`${model.id}-${modelIdx}`)}
                                                <div
                                                        class=" flex space-x-4 cursor-pointer w-full px-3 py-2 dark:hover:bg-white/5 hover:bg-black/5 rounded-xl transition {model
                                                                ?.meta?.hidden
                                                                ? 'opacity-50 dark:opacity-50'
                                                                : ''}"
                                                        id="model-item-{model.id}"
                                                >
                                                        <button
                                                                class=" flex flex-1 text-left space-x-3.5 cursor-pointer w-full"
                                                                type="button"
                                                                on:click={() => {
                                                                        selectedModelId = model.id;
                                                                }}
                                                        >
                                                                <div class=" self-center w-9">
                                                                        <div
                                                                                class=" rounded-full object-cover {(model?.is_active ?? true)
                                                                                        ? ''
                                                                                        : 'opacity-50 dark:opacity-50'} "
                                                                        >
                                                                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-5 h-5 text-black dark:text-white"><path d="M12.5 3.444a1 1 0 0 0-1 0l-6.253 3.61 6.768 3.807 6.955-3.682-6.47-3.735Zm7.16 5.632L13 12.602v7.666l6.16-3.556a1 1 0 0 0 .5-.867V9.076ZM11 20.268v-7.683L4.34 8.839v7.006a1 1 0 0 0 .5.867L11 20.268Zm-.5-18.557a3 3 0 0 1 3 0l6.66 3.846a3 3 0 0 1 1.5 2.598v7.69a3 3 0 0 1-1.5 2.598L13.5 22.29a3 3 0 0 1-3 0l-6.66-3.846a3 3 0 0 1-1.5-2.598v-7.69a3 3 0 0 1 1.5-2.598L10.5 1.71Z" fill="currentColor"/></svg>
                                                                        </div>
                                                                </div>

                                                                <div
                                                                        class=" flex-1 self-center {(model?.is_active ?? true) ? '' : 'text-gray-500'}"
                                                                >
                                                                        <Tooltip
                                                                                content={marked.parse(
                                                                                        !!model?.meta?.description
                                                                                                ? model?.meta?.description
                                                                                                : model?.ollama?.digest
                                                                                                        ? `${model?.ollama?.digest} **(${model?.ollama?.modified_at})**`
                                                                                                        : model.id
                                                                                )}
                                                                                className=" w-fit"
                                                                                placement="top-start"
                                                                        >
                                                                                <div class="font-medium line-clamp-1 flex items-center gap-2">
                                                                                        {model.name}

                                                                                        <Badge
                                                                                                type={(model?.access_grants ?? []).some(
                                                                                                        (g) =>
                                                                                                                g.principal_type === 'user' &&
                                                                                                                g.principal_id === '*' &&
                                                                                                                g.permission === 'read'
                                                                                                )
                                                                                                        ? 'success'
                                                                                                        : 'muted'}
                                                                                                content={(model?.access_grants ?? []).some(
                                                                                                        (g) =>
                                                                                                                g.principal_type === 'user' &&
                                                                                                                g.principal_id === '*' &&
                                                                                                                g.permission === 'read'
                                                                                                )
                                                                                                        ? $i18n.t('Public')
                                                                                                        : $i18n.t('Private')}
                                                                                        />
                                                                                </div>
                                                                        </Tooltip>
                                                                        <div
                                                                                class=" text-xs overflow-hidden text-ellipsis line-clamp-1 flex items-center gap-1 text-gray-500"
                                                                        >
                                                                                <span class=" line-clamp-1">
                                                                                        {!!model?.meta?.description
                                                                                                ? model?.meta?.description
                                                                                                : model?.ollama?.digest
                                                                                                        ? `${model.id} (${model?.ollama?.digest})`
                                                                                                        : model.id}
                                                                                </span>
                                                                        </div>
                                                                </div>
                                                        </button>
                                                        <div class="flex flex-row gap-0.5 items-center self-center">
                                                                {#if shiftKey}
                                                                        <Tooltip content={model?.meta?.hidden ? $i18n.t('Show') : $i18n.t('Hide')}>
                                                                                <button
                                                                                        class="self-center w-fit text-sm px-2 py-2 dark:text-gray-300 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
                                                                                        type="button"
                                                                                        on:click={() => {
                                                                                                hideModelHandler(model);
                                                                                        }}
                                                                                >
                                                                                        {#if model?.meta?.hidden}
                                                                                                <EyeSlash />
                                                                                        {:else}
                                                                                                <Eye />
                                                                                        {/if}
                                                                                </button>
                                                                        </Tooltip>
                                                                {:else}
                                                                        <button
                                                                                class="self-center w-fit text-sm px-2 py-2 dark:text-gray-300 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
                                                                                type="button"
                                                                                on:click={() => {
                                                                                        selectedModelId = model.id;
                                                                                }}
                                                                        >
                                                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg" class="w-4 h-4"><path d="M18.293 5.70712C17.3028 4.71693 15.6974 4.71693 14.7072 5.70712L14.4143 6.00001L18.0001 9.5858L18.293 9.2929C19.2832 8.30272 19.2832 6.69731 18.293 5.70712ZM16.5859 11L13.0001 7.41422L7.15744 13.2569C6.59313 13.8212 6.40354 14.0164 6.25776 14.2298C6.11763 14.4349 6.00352 14.6566 5.91806 14.8899C5.82914 15.1325 5.78049 15.4003 5.64929 16.1875L5.21663 18.7835L7.8126 18.3508C8.5998 18.2196 8.86755 18.1709 9.1102 18.082C9.34345 17.9966 9.56519 17.8825 9.77031 17.7423C9.9837 17.5965 10.1789 17.407 10.7432 16.8426L16.5859 11ZM13.293 4.29291C15.0642 2.52167 17.9359 2.52167 19.7072 4.2929C21.4784 6.06414 21.4784 8.93588 19.7072 10.7071L12.1574 18.2569C12.1364 18.2779 12.1157 18.2986 12.0952 18.3191C11.6165 18.798 11.2849 19.1298 10.8985 19.3938C10.5566 19.6273 10.1871 19.8175 9.79829 19.9599C9.35884 20.121 8.89618 20.198 8.22816 20.3091C8.19962 20.3139 8.17071 20.3187 8.1414 20.3236L5.26923 20.8023C5.25973 20.8039 5.25015 20.8055 5.2405 20.8071C5.07988 20.8339 4.90018 20.8639 4.74411 20.8757C4.57393 20.8885 4.3032 20.893 4.01707 20.7703C3.66337 20.6186 3.38151 20.3367 3.2298 19.983C3.10708 19.6969 3.11156 19.4262 3.1244 19.256C3.13618 19.0999 3.16619 18.9202 3.19302 18.7596C3.19463 18.7499 3.19622 18.7403 3.19781 18.7309L3.6765 15.8587C3.68139 15.8294 3.6862 15.8004 3.69096 15.7719C3.80213 15.1039 3.87913 14.6412 4.04015 14.2018C4.1826 13.813 4.37278 13.4435 4.60632 13.1016C4.87033 12.7152 5.20204 12.3836 5.681 11.9049C5.70147 11.8844 5.72221 11.8637 5.74323 11.8426L13.293 4.29291Z" fill="currentColor"/></svg>
                                                                        </button>

                                                                        <ModelMenu
                                                                                user={$user}
                                                                                {model}
                                                                                exportHandler={() => {
                                                                                        exportModelHandler(model);
                                                                                }}
                                                                                hideHandler={() => {
                                                                                        hideModelHandler(model);
                                                                                }}
                                                                                pinModelHandler={() => {
                                                                                        pinModelHandler(model.id);
                                                                                }}
                                                                                copyLinkHandler={() => {
                                                                                        copyLinkHandler(model);
                                                                                }}
                                                                                cloneHandler={() => {
                                                                                        cloneHandler(model);
                                                                                }}
                                                                                onClose={() => {}}
                                                                        >
                                                                                <button
                                                                                        class="self-center w-fit text-sm p-1.5 dark:text-gray-300 dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
                                                                                        type="button"
                                                                                >
                                                                                        <EllipsisHorizontal className="size-5" />
                                                                                </button>
                                                                        </ModelMenu>

                                                                        <div class="ml-1">
                                                                                <Tooltip
                                                                                        content={(model?.is_active ?? true)
                                                                                                ? $i18n.t('Enabled')
                                                                                                : $i18n.t('Disabled')}
                                                                                >
                                                                                        <Switch
                                                                                                bind:state={model.is_active}
                                                                                                on:change={async () => {
                                                                                                        toggleModelHandler(model);
                                                                                                }}
                                                                                        />
                                                                                </Tooltip>
                                                                        </div>
                                                                {/if}
                                                        </div>
                                                </div>
                                        {/each}
                                {:else}
                                        <div class=" w-full h-full flex flex-col justify-center items-center my-16 mb-24">
                                                <div class="max-w-md text-center">
                                                        <div class=" text-3xl mb-3">😕</div>
                                                        <div class=" text-lg font-medium mb-1">{$i18n.t('No models found')}</div>
                                                        <div class=" text-gray-500 text-center text-xs">
                                                                {$i18n.t('Try adjusting your search or filter to find what you are looking for.')}
                                                        </div>
                                                </div>
                                        </div>
                                {/if}
                        </div>

                        {#if filteredModels.length > perPage}
                                <Pagination bind:page={currentPage} count={filteredModels.length} {perPage} />
                        {/if}
                </div>
        {:else}
                <ModelEditor
                        edit
                        model={models.find((m) => m.id === selectedModelId)}
                        preset={false}
                        onSubmit={(model) => {
                                console.log(model);
                                upsertModelHandler(model);
                                selectedModelId = null;
                        }}
                        onBack={async () => {
                                selectedModelId = null;
                                await init();
                        }}
                />
        {/if}
{:else}
        <div class=" h-full w-full flex justify-center items-center">
                <Spinner className="size-5" />
        </div>
{/if}
