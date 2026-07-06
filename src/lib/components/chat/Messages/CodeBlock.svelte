<script lang="ts">
        import hljs from 'highlight.js';
        import { toast } from 'svelte-sonner';
        import { getContext, onMount, tick, onDestroy } from 'svelte';
        import { config, settings, pyodideWorker as pyodideWorkerStore } from '$lib/stores';

        import PyodideWorker from '$lib/workers/pyodide.worker?worker';
        import { executeCode } from '$lib/apis/utils';
        import {
                copyToClipboard,
                initMermaid,
                renderMermaidDiagram,
                renderVegaVisualization,
                unescapeHtml
        } from '$lib/utils';
        import { injectCsp } from '$lib/utils/csp';

        import 'highlight.js/styles/github-dark.min.css';
        import equal from 'fast-deep-equal';

        import CodeEditor from '$lib/components/common/CodeEditor.svelte';
        import SvgPanZoom from '$lib/components/common/SVGPanZoom.svelte';

        import ChevronUp from '$lib/components/icons/ChevronUp.svelte';
        import ChevronUpDown from '$lib/components/icons/ChevronUpDown.svelte';
        import CommandLine from '$lib/components/icons/CommandLine.svelte';
        import Cube from '$lib/components/icons/Cube.svelte';
        import Play from '$lib/components/icons/Play.svelte';
        import Tooltip from '$lib/components/common/Tooltip.svelte';

        const i18n = getContext('i18n');

        export let id = '';
        export let edit = true;

        export let onSave = (e) => {};
        export let onUpdate = (e) => {};
        export let onPreview = (e) => {};

        export let save = false;
        export let run = true;
        export let preview = false;
        export let collapsed = false;

        export let token;
        export let lang = '';
        export let code = '';
        export let attributes = {};

        export let className = '';
        export let editorClassName = '';
        export let stickyButtonsClassName = 'top-0';

        let localPyodideWorker = null;

        let _code = '';
        $: if (code) {
                updateCode();
        }

        const updateCode = () => {
                _code = code;
        };

        let _token = null;

        let renderHTML = null;
        let renderError = null;

        let highlightedCode = null;
        let executing = false;

        let stdout = null;
        let stderr = null;
        let result = null;
        let files = null;

        let copied = false;
        let saved = false;
        let showPreview = false;

        $: canPreview = ['html', 'svg'].includes(lang) || (lang === 'xml' && _code?.trim().startsWith('<svg'));

        const collapseCodeBlock = () => {
                collapsed = !collapsed;
        };

        const saveCode = () => {
                saved = true;

                code = _code;
                onSave(code);

                setTimeout(() => {
                        saved = false;
                }, 1000);
        };

        const copyCode = async () => {
                copied = true;
                await copyToClipboard(_code);

                setTimeout(() => {
                        copied = false;
                }, 1000);
        };

        const previewCode = () => {
                onPreview(code);
        };

        const checkPythonCode = (str) => {
                // Check if the string contains typical Python syntax characters
                const pythonSyntax = [
                        'def ',
                        'else:',
                        'elif ',
                        'try:',
                        'except:',
                        'finally:',
                        'yield ',
                        'lambda ',
                        'assert ',
                        'nonlocal ',
                        'del ',
                        'True',
                        'False',
                        'None',
                        ' and ',
                        ' or ',
                        ' not ',
                        ' in ',
                        ' is ',
                        ' with '
                ];

                for (let syntax of pythonSyntax) {
                        if (str.includes(syntax)) {
                                return true;
                        }
                }

                // If none of the above conditions met, it's probably not Python code
                return false;
        };

        const executePython = async (code) => {
                result = null;
                stdout = null;
                stderr = null;

                executing = true;

                if ($config?.code?.engine === 'jupyter') {
                        const output = await executeCode(localStorage.token, code).catch((error) => {
                                toast.error(`${error}`);
                                return null;
                        });

                        if (output) {
                                if (output['stdout']) {
                                        stdout = output['stdout'];
                                        const stdoutLines = stdout.split('\n');

                                        for (const [idx, line] of stdoutLines.entries()) {
                                                if (line.startsWith('data:image/png;base64')) {
                                                        if (files) {
                                                                files.push({
                                                                        type: 'image/png',
                                                                        data: line
                                                                });
                                                        } else {
                                                                files = [
                                                                        {
                                                                                type: 'image/png',
                                                                                data: line
                                                                        }
                                                                ];
                                                        }

                                                        if (stdout.includes(`${line}\n`)) {
                                                                stdout = stdout.replace(`${line}\n`, ``);
                                                        } else if (stdout.includes(`${line}`)) {
                                                                stdout = stdout.replace(`${line}`, ``);
                                                        }
                                                }
                                        }
                                }

                                if (output['result']) {
                                        result = output['result'];
                                        const resultLines = result.split('\n');

                                        for (const [idx, line] of resultLines.entries()) {
                                                if (line.startsWith('data:image/png;base64')) {
                                                        if (files) {
                                                                files.push({
                                                                        type: 'image/png',
                                                                        data: line
                                                                });
                                                        } else {
                                                                files = [
                                                                        {
                                                                                type: 'image/png',
                                                                                data: line
                                                                        }
                                                                ];
                                                        }

                                                        if (result.includes(`${line}\n`)) {
                                                                result = result.replace(`${line}\n`, ``);
                                                        } else if (result.includes(`${line}`)) {
                                                                result = result.replace(`${line}`, ``);
                                                        }
                                                }
                                        }
                                }

                                output['stderr'] && (stderr = output['stderr']);
                        }

                        executing = false;
                } else {
                        executePythonAsWorker(code);
                }
        };

        const executePythonAsWorker = async (code) => {
                let packages = [
                        /\bimport\s+requests\b|\bfrom\s+requests\b/.test(code) ? 'requests' : null,
                        /\bimport\s+bs4\b|\bfrom\s+bs4\b/.test(code) ? 'beautifulsoup4' : null,
                        /\bimport\s+numpy\b|\bfrom\s+numpy\b/.test(code) ? 'numpy' : null,
                        /\bimport\s+pandas\b|\bfrom\s+pandas\b/.test(code) ? 'pandas' : null,
                        /\bimport\s+matplotlib\b|\bfrom\s+matplotlib\b/.test(code) ? 'matplotlib' : null,
                        /\bimport\s+seaborn\b|\bfrom\s+seaborn\b/.test(code) ? 'seaborn' : null,
                        /\bimport\s+sklearn\b|\bfrom\s+sklearn\b/.test(code) ? 'scikit-learn' : null,
                        /\bimport\s+scipy\b|\bfrom\s+scipy\b/.test(code) ? 'scipy' : null,
                        /\bimport\s+re\b|\bfrom\s+re\b/.test(code) ? 'regex' : null,
                        /\bimport\s+seaborn\b|\bfrom\s+seaborn\b/.test(code) ? 'seaborn' : null,
                        /\bimport\s+sympy\b|\bfrom\s+sympy\b/.test(code) ? 'sympy' : null,
                        /\bimport\s+tiktoken\b|\bfrom\s+tiktoken\b/.test(code) ? 'tiktoken' : null,
                        /\bimport\s+pytz\b|\bfrom\s+pytz\b/.test(code) ? 'pytz' : null
                ].filter(Boolean);

                console.log(packages);

                // Reuse the shared Pyodide worker when code interpreter is active,
                // so files written here are immediately visible in PyodideFileNav.
                // Otherwise fall back to a throwaway worker.
                const sharedWorker = $pyodideWorkerStore;
                const isShared = !!sharedWorker;
                const worker = sharedWorker ?? new PyodideWorker();

                if (!isShared) {
                        localPyodideWorker = worker;
                }

                worker.postMessage({
                        id: id,
                        code: code,
                        packages: packages
                });

                const timeoutId = setTimeout(() => {
                        if (executing) {
                                executing = false;
                                stderr = 'Execution Time Limit Exceeded';
                                if (!isShared) {
                                        worker.terminate();
                                        localPyodideWorker = null;
                                }
                        }
                }, 60000);

                const handler = (event) => {
                        // Ignore messages from other requests on the shared worker
                        if (event.data?.id !== id) return;

                        console.log('pyodideWorker.onmessage', event);
                        const { id: _id, ...data } = event.data;

                        console.log(_id, data);

                        if (data['stdout']) {
                                stdout = data['stdout'];
                                const stdoutLines = stdout.split('\n');

                                for (const [idx, line] of stdoutLines.entries()) {
                                        if (line.startsWith('data:image/png;base64')) {
                                                if (files) {
                                                        files.push({
                                                                type: 'image/png',
                                                                data: line
                                                        });
                                                } else {
                                                        files = [
                                                                {
                                                                        type: 'image/png',
                                                                        data: line
                                                                }
                                                        ];
                                                }

                                                if (stdout.includes(`${line}\n`)) {
                                                        stdout = stdout.replace(`${line}\n`, ``);
                                                } else if (stdout.includes(`${line}`)) {
                                                        stdout = stdout.replace(`${line}`, ``);
                                                }
                                        }
                                }
                        }

                        if (data['result']) {
                                result = data['result'];
                                const resultLines = result.split('\n');

                                for (const [idx, line] of resultLines.entries()) {
                                        if (line.startsWith('data:image/png;base64')) {
                                                if (files) {
                                                        files.push({
                                                                type: 'image/png',
                                                                data: line
                                                        });
                                                } else {
                                                        files = [
                                                                {
                                                                        type: 'image/png',
                                                                        data: line
                                                                }
                                                        ];
                                                }

                                                if (result.startsWith(`${line}\n`)) {
                                                        result = result.replace(`${line}\n`, ``);
                                                } else if (result.startsWith(`${line}`)) {
                                                        result = result.replace(`${line}`, ``);
                                                }
                                        }
                                }
                        }

                        data['stderr'] && (stderr = data['stderr']);
                        data['result'] && (result = data['result']);

                        clearTimeout(timeoutId);
                        worker.removeEventListener('message', handler);
                        executing = false;

                        // Signal PyodideFileNav to auto-refresh after execution
                        window.dispatchEvent(new Event('pyodide:files'));
                };

                worker.addEventListener('message', handler);

                worker.onerror = (event) => {
                        console.log('pyodideWorker.onerror', event);
                        clearTimeout(timeoutId);
                        worker.removeEventListener('message', handler);
                        executing = false;
                };
        };

        let mermaid = null;
        const renderMermaid = async (code) => {
                if (!mermaid) {
                        mermaid = await initMermaid();
                }
                return await renderMermaidDiagram(mermaid, code);
        };

        const render = async () => {
                onUpdate(token);
                if (lang === 'mermaid' && (token?.raw ?? '').slice(-4).includes('```')) {
                        try {
                                renderHTML = await renderMermaid(code);
                        } catch (error) {
                                console.error('Failed to render mermaid diagram:', error);
                                const errorMsg = error instanceof Error ? error.message : String(error);
                                renderError = $i18n.t('Failed to render diagram') + `: ${errorMsg}`;
                                renderHTML = null;
                        }
                } else if (
                        (lang === 'vega' || lang === 'vega-lite') &&
                        (token?.raw ?? '').slice(-4).includes('```')
                ) {
                        try {
                                renderHTML = await renderVegaVisualization(code);
                        } catch (error) {
                                console.error('Failed to render Vega visualization:', error);
                                const errorMsg = error instanceof Error ? error.message : String(error);
                                renderError = $i18n.t('Failed to render visualization') + `: ${errorMsg}`;
                                renderHTML = null;
                        }
                }
        };

        $: if (token) {
                if (token.text !== _token?.text || token.raw !== _token?.raw) {
                        _token = token;
                } else if (!equal(token, _token)) {
                        _token = token;
                }
        }

        $: if (_token) {
                render();
        }

        $: if (attributes) {
                onAttributesUpdate();
        }

        const onAttributesUpdate = () => {
                if (attributes?.output) {
                        try {
                                const output = JSON.parse(unescapeHtml(attributes.output));
                                stdout = output.stdout;
                                stderr = output.stderr;
                                result = output.result;
                        } catch (error) {
                                console.error('Error:', error);
                        }
                }
        };

        onMount(async () => {
                if (token) {
                        onUpdate(token);
                }
        });

        onDestroy(() => {
                if (localPyodideWorker) {
                        localPyodideWorker.terminate();
                        localPyodideWorker = null;
                }
        });
        let fullscreenPreview = false;
        let fullscreenShowCode = false;
        let fullscreenRect = { top: 0, left: 0, width: 0, height: 0 };
        let fullscreenRectObserver: ResizeObserver | null = null;

        const updateFullscreenRect = () => {
                const el = document.getElementById('chat-container');
                if (!el) return;
                const r = el.getBoundingClientRect();
                fullscreenRect = { top: r.top, left: r.left, width: r.width, height: r.height };
        };

        const handleFullscreenKeydown = (e: KeyboardEvent) => {
                if (e.key === 'Escape') {
                        closeFullscreenPreview();
                }
        };

        const openFullscreenPreview = async () => {
                code = _code;
                showPreview = true;
                fullscreenPreview = true;
                await tick();
                updateFullscreenRect();
                window.addEventListener('resize', updateFullscreenRect);
                window.addEventListener('keydown', handleFullscreenKeydown);
                const el = document.getElementById('chat-container');
                if (el && typeof ResizeObserver !== 'undefined') {
                        fullscreenRectObserver = new ResizeObserver(updateFullscreenRect);
                        fullscreenRectObserver.observe(el);
                }
        };

        const closeFullscreenPreview = () => {
                fullscreenPreview = false;
                window.removeEventListener('resize', updateFullscreenRect);
                window.removeEventListener('keydown', handleFullscreenKeydown);
                fullscreenRectObserver?.disconnect();
                fullscreenRectObserver = null;
        };

        const downloadPreview = () => {
                const isSvg = lang === 'svg';
                const blob = new Blob([_code], { type: isSvg ? 'image/svg+xml' : 'text/html' });
                const url = URL.createObjectURL(blob);
                const a = document.createElement('a');
                a.href = url;
                a.download = `preview-${id || 'code'}.${isSvg ? 'svg' : 'html'}`;
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
        };

        const portal = (node: HTMLElement) => {
                document.body.appendChild(node);
                return {
                        destroy() {
                                if (node.parentNode) {
                                        node.parentNode.removeChild(node);
                                }
                        }
                };
        };

        onDestroy(() => {
                window.removeEventListener('resize', updateFullscreenRect);
                window.removeEventListener('keydown', handleFullscreenKeydown);
                fullscreenRectObserver?.disconnect();
        });

</script>

<div>
        <div
                class="group relative {className} flex flex-col rounded-2xl border border-gray-100/30 dark:border-gray-850/30 my-0.5 overflow-hidden"
                dir="ltr"
        >
                {#if ['mermaid', 'vega', 'vega-lite'].includes(lang)}
                        {#if renderHTML}
                                <SvgPanZoom
                                        className=" rounded-2xl max-h-fit overflow-hidden"
                                        svg={renderHTML}
                                        content={_token.text}
                                />
                        {:else}
                                <div class="p-3">
                                        {#if renderError}
                                                <div
                                                        class="flex gap-2.5 border px-4 py-3 border-red-600/10 bg-red-600/10 rounded-2xl mb-2"
                                                >
                                                        {renderError}
                                                </div>
                                        {/if}
                                        <pre>{code}</pre>
                                </div>
                        {/if}
                {:else}
                        <div
                                class="py-1.5 px-3 gap-2 flex items-center justify-between w-full text-xs text-black dark:text-white bg-[#f6f6f6] dark:bg-black border-b border-transparent"
                        >
                                <div class="flex items-center gap-1.5 flex-1 truncate text-gray-500 dark:text-gray-400">
                                        <div
                                                class="flex items-center justify-center rounded-md border border-gray-200 dark:border-gray-800 p-1 shrink-0"
                                        >
                                                <svg class="size-4" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M7.79289 9.04289C8.18342 8.65237 8.81658 8.65237 9.20711 9.04289L11.4571 11.2929C11.8476 11.6834 11.8476 12.3166 11.4571 12.7071L9.20711 14.9571C8.81658 15.3476 8.18342 15.3476 7.79289 14.9571C7.40237 14.5666 7.40237 13.9334 7.79289 13.5429L9.33579 12L7.79289 10.4571C7.40237 10.0666 7.40237 9.43342 7.79289 9.04289ZM12.25 14.25C12.25 13.6977 12.6977 13.25 13.25 13.25H15.5C16.0523 13.25 16.5 13.6977 16.5 14.25C16.5 14.8023 16.0523 15.25 15.5 15.25H13.25C12.6977 15.25 12.25 14.8023 12.25 14.25Z" fill="currentColor"/><path d="M2 8C2 5.79086 3.79086 4 6 4C6.55228 4 7 4.44772 7 5C7 5.55228 6.55228 6 6 6C4.89543 6 4 6.89543 4 8V16C4 17.1046 4.89543 18 6 18C6.55228 18 7 18.4477 7 19C7 19.5523 6.55228 20 6 20C3.79086 20 2 18.2091 2 16V8ZM17 5C17 4.44772 17.4477 4 18 4C20.2091 4 22 5.79086 22 8V16C22 18.2091 20.2091 20 18 20C17.4477 20 17 19.5523 17 19C17 18.4477 17.4477 18 18 18C19.1046 18 20 17.1046 20 16V8C20 6.89543 19.1046 6 18 6C17.4477 6 17 5.55228 17 5Z" fill="currentColor"/></svg>
                                        </div>
                                        <Tooltip content={lang} placement="top-start">
                                                <span class="truncate text-ellipsis font-medium uppercase tracking-wide text-[11px]">
                                                        {lang || $i18n.t('code')}
                                                </span>
                                        </Tooltip>
                                </div>

                                <div class="flex items-center gap-0.5 shrink-0">
                                        {#if preview && canPreview}
                                                <Tooltip content={$i18n.t('Code')}>
                                                        <button
                                                                class="flex items-center justify-center p-0.5 rounded-lg transition-colors {!showPreview
                                                                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200'
                                                                        : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300'}"
                                                                on:click={() => (showPreview = false)}
                                                                aria-label={$i18n.t('Code')}
                                                                aria-pressed={!showPreview}
                                                        >
                                                                <svg class="size-6" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M14.447 7.106a1 1 0 0 1 .447 1.341l-4 8a1 1 0 1 1-1.788-.894l4-8a1 1 0 0 1 1.341-.447ZM6.6 7.2a1 1 0 0 1 .2 1.4L4.25 12l2.55 3.4a1 1 0 0 1-1.6 1.2l-3-4a1 1 0 0 1 0-1.2l3-4a1 1 0 0 1 1.4-.2Zm10.8 0a1 1 0 0 1 1.4.2l3 4a1 1 0 0 1 0 1.2l-3 4a1 1 0 0 1-1.6-1.2l2.55-3.4-2.55-3.4a1 1 0 0 1 .2-1.4Z" fill="currentColor"/></svg>
                                                        </button>
                                                </Tooltip>

                                                <Tooltip content={$i18n.t('Preview')}>
                                                        <button
                                                                class="run-code-button flex items-center justify-center p-1.5 rounded-lg transition-colors {showPreview
                                                                        ? 'bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200'
                                                                        : 'text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300'}"
                                                                on:click={() => {
                                                                        code = _code;
                                                                        showPreview = true;
                                                                }}
                                                                aria-label={$i18n.t('Preview')}
aria-pressed={showPreview}
                                                        >
                                                                <svg class="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" xmlns="http://www.w3.org/2000/svg"><path d="M7 7.638v8.724c0 1.294 1.464 2.075 2.577 1.376l6.94-4.363a1.615 1.615 0 0 0 0-2.75l-6.94-4.363C8.464 5.562 7 6.344 7 7.638Z"/></svg>
                                                        </button>
                                                </Tooltip>
                                        <Tooltip content={$i18n.t('Open in full screen')}>
                                                <button
                                                        class="flex items-center justify-center p-0.5 rounded-lg transition-colors text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300"
                                                        on:click={openFullscreenPreview}
                                                        aria-label={$i18n.t('Open in full screen')}
                                                >
                                                        <svg class="size-6" width="26" height="26" viewBox="0 0 26 26" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 7a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v4a1 1 0 1 1-2 0V8h-3a1 1 0 0 1-1-1Zm-5 5a1 1 0 0 1 1 1v3h3a1 1 0 1 1 0 2H7a1 1 0 0 1-1-1v-4a1 1 0 0 1 1-1Z" fill="currentColor"/></svg>
                                                </button>
                                        </Tooltip>
                                        {:else}
                                                <Tooltip content={collapsed ? $i18n.t('Expand') : $i18n.t('Collapse')}>
                                                        <button
                                                                class="flex items-center justify-center p-1.5 rounded-lg transition-colors text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300"
                                                                on:click={collapseCodeBlock}
                                                                aria-label={collapsed ? $i18n.t('Expand') : $i18n.t('Collapse')}
                                                        >
                                                                <ChevronUpDown className="size-4" strokeWidth="1.8" />
                                                        </button>
                                                </Tooltip>
                                        {/if}

                                        {#if ($config?.features?.enable_code_execution ?? true) && (lang.toLowerCase() === 'python' || lang.toLowerCase() === 'py' || (lang === '' && checkPythonCode(code)))}
                                                {#if executing}
                                                        <div
                                                                class="run-code-button flex items-center justify-center p-1.5 cursor-not-allowed text-gray-400 dark:text-gray-500"
                                                        >
                                                                <svg
                                                                        class="size-4 animate-spin"
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        fill="none"
                                                                        viewBox="0 0 24 24"
                                                                >
                                                                        <circle
                                                                                class="opacity-25"
                                                                                cx="12"
                                                                                cy="12"
                                                                                r="10"
                                                                                stroke="currentColor"
                                                                                stroke-width="3"
                                                                        />
                                                                        <path
                                                                                class="opacity-75"
                                                                                fill="currentColor"
                                                                                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
                                                                        />
                                                                </svg>
                                                        </div>
                                                {:else if run}
                                                        <Tooltip content={$i18n.t('Run')}>
                                                                <button
                                                                        class="run-code-button flex items-center justify-center p-1.5 rounded-lg transition-colors text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300"
                                                                        on:click={async () => {
                                                                                code = _code;
                                                                                await tick();
                                                                                executePython(code);
                                                                        }}
                                                                        aria-label={$i18n.t('Run')}
                                                                >
                                                                        <Play className="size-4" strokeWidth="1.8" />
                                                                </button>
                                                        </Tooltip>
                                                {/if}
                                        {/if}


                                        <Tooltip content={copied ? $i18n.t('Copied') : $i18n.t('Copy')}>
                                                <button
                                                        class="copy-code-button flex items-center justify-center p-1.5 rounded-lg transition-colors text-gray-400 dark:text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-300"
                                                        on:click={copyCode}
                                                        aria-label={copied ? $i18n.t('Copied') : $i18n.t('Copy')}
                                                >
                                                        {#if copied}
                                                                <svg
                                                                        xmlns="http://www.w3.org/2000/svg"
                                                                        fill="none"
                                                                        viewBox="0 0 24 24"
                                                                        stroke-width="1.8"
                                                                        stroke="currentColor"
                                                                        class="size-4"
                                                                >
                                                                        <path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" />
                                                                </svg>
                                                        {:else}
                                                                <svg class="size-4" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12.7587 2H16.2413C17.0463 1.99999 17.7106 1.99998 18.2518 2.04419C18.8139 2.09012 19.3306 2.18868 19.816 2.43597C20.5686 2.81947 21.1805 3.43139 21.564 4.18404C21.8113 4.66937 21.9099 5.18608 21.9558 5.74817C22 6.28936 22 6.95372 22 7.75868V11.2413C22 12.0463 22 12.7106 21.9558 13.2518C21.9099 13.8139 21.8113 14.3306 21.564 14.816C21.1805 15.5686 20.5686 16.1805 19.816 16.564C19.3306 16.8113 18.8139 16.9099 18.2518 16.9558C17.8906 16.9853 17.4745 16.9951 16.9984 16.9984C16.9951 17.4745 16.9853 17.8906 16.9558 18.2518C16.9099 18.8139 16.8113 19.3306 16.564 19.816C16.1805 20.5686 15.5686 21.1805 14.816 21.564C14.3306 21.8113 13.8139 21.9099 13.2518 21.9558C12.7106 22 12.0463 22 11.2413 22H7.75868C6.95372 22 6.28936 22 5.74818 21.9558C5.18608 21.9099 4.66937 21.8113 4.18404 21.564C3.43139 21.1805 2.81947 20.5686 2.43597 19.816C2.18868 19.3306 2.09012 18.8139 2.04419 18.2518C1.99998 17.7106 1.99999 17.0463 2 16.2413V12.7587C1.99999 11.9537 1.99998 11.2894 2.04419 10.7482C2.09012 10.1861 2.18868 9.66937 2.43597 9.18404C2.81947 8.43139 3.43139 7.81947 4.18404 7.43598C4.66937 7.18868 5.18608 7.09012 5.74817 7.04419C6.10939 7.01468 6.52548 7.00487 7.00162 7.00162C7.00487 6.52548 7.01468 6.10939 7.04419 5.74817C7.09012 5.18608 7.18868 4.66937 7.43598 4.18404C7.81947 3.43139 8.43139 2.81947 9.18404 2.43597C9.66937 2.18868 10.1861 2.09012 10.7482 2.04419C11.2894 1.99998 11.9537 1.99999 12.7587 2ZM9.00176 7L11.2413 7C12.0463 6.99999 12.7106 6.99998 13.2518 7.04419C13.8139 7.09012 14.3306 7.18868 14.816 7.43598C15.5686 7.81947 16.1805 8.43139 16.564 9.18404C16.8113 9.66937 16.9099 10.1861 16.9558 10.7482C17 11.2894 17 11.9537 17 12.7587V14.9982C17.4455 14.9951 17.7954 14.9864 18.089 14.9624C18.5274 14.9266 18.7516 14.8617 18.908 14.782C19.2843 14.5903 19.5903 14.2843 19.782 13.908C19.8617 13.7516 19.9266 13.5274 19.9624 13.089C19.9992 12.6389 20 12.0566 20 11.2V7.8C20 6.94342 19.9992 6.36113 19.9624 5.91104C19.9266 5.47262 19.8617 5.24842 19.782 5.09202C19.5903 4.7157 19.2843 4.40973 18.908 4.21799C18.7516 4.1383 18.5274 4.07337 18.089 4.03755C17.6389 4.00078 17.0566 4 16.2 4H12.8C11.9434 4 11.3611 4.00078 10.911 4.03755C10.4726 4.07337 10.2484 4.1383 10.092 4.21799C9.7157 4.40973 9.40973 4.7157 9.21799 5.09202C9.1383 5.24842 9.07337 5.47262 9.03755 5.91104C9.01357 6.20463 9.00489 6.55447 9.00176 7ZM5.91104 9.03755C5.47262 9.07337 5.24842 9.1383 5.09202 9.21799C4.7157 9.40973 4.40973 9.7157 4.21799 10.092C4.1383 10.2484 4.07337 10.4726 4.03755 10.911C4.00078 11.3611 4 11.9434 4 12.8V16.2C4 17.0566 4.00078 17.6389 4.03755 18.089C4.07337 18.5274 4.1383 18.7516 4.21799 18.908C4.40973 19.2843 4.7157 19.5903 5.09202 19.782C5.24842 19.8617 5.47262 19.9266 5.91104 19.9624C6.36113 19.9992 6.94342 20 7.8 20H11.2C12.0566 20 12.6389 19.9992 13.089 19.9624C13.5274 19.9266 13.7516 19.8617 13.908 19.782C14.2843 19.5903 14.5903 19.2843 14.782 18.908C14.8617 18.7516 14.9266 18.5274 14.9624 18.089C14.9992 17.6389 15 17.0566 15 16.2V12.8C15 11.9434 14.9992 11.3611 14.9624 10.911C14.9266 10.4726 14.8617 10.2484 14.782 10.092C14.5903 9.7157 14.2843 9.40973 13.908 9.21799C13.7516 9.1383 13.5274 9.07337 13.089 9.03755C12.6389 9.00078 12.0566 9 11.2 9H7.8C6.94342 9 6.36113 9.00078 5.91104 9.03755Z" fill="currentColor"/></svg>
                                                        {/if}
                                                </button>
                                        </Tooltip>
                                </div>
                        </div>

                        <div
                                class="language-{lang} bg-[#f6f6f6] dark:bg-black overflow-hidden {editorClassName
                                        ? editorClassName
                                        : ''}"
                        >

                                {#if !collapsed}
                                        {#if showPreview && canPreview}
                                                <div class="bg-[#f6f6f6] dark:bg-black w-full overflow-hidden">
                                                        <iframe
                                                                title="Preview"
                                                                srcdoc={injectCsp(_code, $config?.ui?.iframe_csp ?? '')}
                                                                class="w-full border-0 h-[480px] bg-white"
                                                                sandbox="allow-scripts allow-downloads{($settings?.iframeSandboxAllowForms ?? false)
                                                                        ? ' allow-forms'
                                                                        : ''}{($settings?.iframeSandboxAllowSameOrigin ?? false)
                                                                        ? ' allow-same-origin'
                                                                        : ''}"
                                                        ></iframe>
                                                </div>
                                        {:else if edit}
                                                <div
                                                        class={preview && canPreview
                                                                ? 'h-[480px] overflow-hidden'
                                                                : ''}
                                                >
                                                        <CodeEditor
                                                                value={code}
                                                                {id}
                                                                {lang}
                                                                onSave={() => {
                                                                        saveCode();
                                                                }}
                                                                onChange={(value) => {
                                                                        _code = value;
                                                                }}
                                                        />
                                                </div>
                                        {:else}
                                                <pre
                                                        class=" hljs p-4 px-5 overflow-x-auto {preview &&
                                                        canPreview
                                                                ? 'h-[480px] overflow-y-auto'
                                                                : ''}"
                                                        style="border-top-left-radius: 0px; border-top-right-radius: 0px; {(executing ||
                                                                stdout ||
                                                                stderr ||
                                                                result) &&
                                                                'border-bottom-left-radius: 0px; border-bottom-right-radius: 0px;'}"><code
                                                                class="language-{lang} rounded-t-none whitespace-pre text-sm"
                                                                >{@html hljs.highlightAuto(code, hljs.getLanguage(lang)?.aliases).value ||
                                                                        code}</code
                                                        ></pre>
                                        {/if}
                                {:else}
                                        <div
                                                class="bg-[#f6f6f6] dark:bg-black dark:text-white rounded-b-2xl! pt-1 pb-2 px-4 flex flex-col gap-2 text-xs"
                                        >
                                                <span class="text-gray-500 italic">
                                                        {$i18n.t('{{COUNT}} hidden lines', {
                                                                COUNT: code.split('\n').length
                                                        })}
                                                </span>
                                        </div>
                                {/if}
                        </div>

                        {#if !collapsed}
                                <div
                                        id="plt-canvas-{id}"
                                        class="bg-[#f6f6f6] dark:bg-black dark:text-white max-w-full overflow-x-auto scrollbar-hidden"
                                />

                                {#if executing || stdout || stderr || result || files}
                                        <div
                                                class="bg-[#f6f6f6] dark:bg-black dark:text-white rounded-b-2xl! pt-2 pb-3 px-3.5 flex flex-col gap-2"
                                        >
                                                {#if executing}
                                                        <div class=" ">
                                                                <div class=" text-gray-500 text-xs mb-1">{$i18n.t('STDOUT/STDERR')}</div>
                                                                <div class="text-sm">{$i18n.t('Running...')}</div>
                                                        </div>
                                                {:else}
                                                        {#if stdout || stderr}
                                                                <div class=" ">
                                                                        <div class=" text-gray-500 text-xs mb-1">{$i18n.t('STDOUT/STDERR')}</div>
                                                                        <div
                                                                                class="text-sm font-mono whitespace-pre-wrap {stdout?.split('\n')?.length > 100
                                                                                        ? `max-h-96`
                                                                                        : ''}  overflow-y-auto"
                                                                        >
                                                                                {stdout || stderr}
                                                                        </div>
                                                                </div>
                                                        {/if}
                                                        {#if result || files}
                                                                <div class=" ">
                                                                        <div class=" text-gray-500 text-xs mb-1">{$i18n.t('RESULT')}</div>
                                                                        {#if result}
                                                                                <div class="text-sm">{`${JSON.stringify(result)}`}</div>
                                                                        {/if}
                                                                        {#if files}
                                                                                <div class="flex flex-col gap-2">
                                                                                        {#each files as file}
                                                                                                {#if file.type.startsWith('image')}
                                                                                                        <img src={file.data} alt="Output" class=" w-full max-w-[36rem]" />
                                                                                                {/if}
                                                                                        {/each}
                                                                                </div>
                                                                        {/if}
                                                                </div>
                                                        {/if}
                                                {/if}
                                        </div>
                                {/if}
                        {/if}
                {/if}
        </div>
        {#if fullscreenPreview && canPreview}
                <div
                        use:portal
                        class="fixed z-[9999] flex flex-col bg-white dark:bg-gray-900 shadow-2xl"
                        style="top: {fullscreenRect.top}px; left: {fullscreenRect.left}px; width: {fullscreenRect.width}px; height: {fullscreenRect.height}px;"
                >
                        <div
                                class="pointer-events-auto z-20 flex items-center justify-between px-3 py-2 shrink-0 border-b border-gray-100 dark:border-gray-800"
                        >
                                <div class="flex items-center gap-1">
                                        <Tooltip content={$i18n.t('Close')}>
                                                <button
                                                        class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                        on:click={closeFullscreenPreview}
                                                        aria-label={$i18n.t('Close')}
                                                >
                                                        <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M5.63603 5.63603C6.02656 5.24551 6.65972 5.24551 7.05025 5.63603L12 10.5858L16.9497 5.63603C17.3403 5.24551 17.9734 5.24551 18.364 5.63603C18.7545 6.02656 18.7545 6.65972 18.364 7.05025L13.4142 12L18.364 16.9497C18.7545 17.3403 18.7545 17.9734 18.364 18.364C17.9734 18.7545 17.3403 18.7545 16.9497 18.364L12 13.4142L7.05025 18.364C6.65972 18.7545 6.02656 18.7545 5.63603 18.364C5.24551 17.9734 5.24551 17.3403 5.63603 16.9497L10.5858 12L5.63603 7.05025C5.24551 6.65972 5.24551 6.02656 5.63603 5.63603Z" fill="currentColor"/></svg>
                                                </button>
                                        </Tooltip>

                                        <button
                                                class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                on:click={() => (fullscreenShowCode = !fullscreenShowCode)}
                                                aria-pressed={fullscreenShowCode}
                                                aria-label={fullscreenShowCode ? $i18n.t('Hide code') : $i18n.t('Show code')}
                                        >
                                                <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M7.79289 9.04289C8.18342 8.65237 8.81658 8.65237 9.20711 9.04289L11.4571 11.2929C11.8476 11.6834 11.8476 12.3166 11.4571 12.7071L9.20711 14.9571C8.81658 15.3476 8.18342 15.3476 7.79289 14.9571C7.40237 14.5666 7.40237 13.9334 7.79289 13.5429L9.33579 12L7.79289 10.4571C7.40237 10.0666 7.40237 9.43342 7.79289 9.04289ZM12.25 14.25C12.25 13.6977 12.6977 13.25 13.25 13.25H15.5C16.0523 13.25 16.5 13.6977 16.5 14.25C16.5 14.8023 16.0523 15.25 15.5 15.25H13.25C12.6977 15.25 12.25 14.8023 12.25 14.25Z" fill="currentColor"/><path d="M2 8C2 5.79086 3.79086 4 6 4C6.55228 4 7 4.44772 7 5C7 5.55228 6.55228 6 6 6C4.89543 6 4 6.89543 4 8V16C4 17.1046 4.89543 18 6 18C6.55228 18 7 18.4477 7 19C7 19.5523 6.55228 20 6 20C3.79086 20 2 18.2091 2 16V8ZM17 5C17 4.44772 17.4477 4 18 4C20.2091 4 22 5.79086 22 8V16C22 18.2091 20.2091 20 18 20C17.4477 20 17 19.5523 17 19C17 18.4477 17.4477 18 18 18C19.1046 18 20 17.1046 20 16V8C20 6.89543 19.1046 6 18 6C17.4477 6 17 5.55228 17 5Z" fill="currentColor"/></svg>
                                        </button>
                                </div>

                                <div class="flex items-center gap-0.5">
                                        <Tooltip content={copied ? $i18n.t('Copied') : $i18n.t('Copy')}>
                                                <button
                                                        class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                        on:click={copyCode}
                                                        aria-label={copied ? $i18n.t('Copied') : $i18n.t('Copy')}
                                                >
                                                        {#if copied}
                                                                <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" class="size-6"><path stroke-linecap="round" stroke-linejoin="round" d="m4.5 12.75 6 6 9-13.5" /></svg>
                                                        {:else}
                                                                <svg class="size-6" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12.7587 2H16.2413C17.0463 1.99999 17.7106 1.99998 18.2518 2.04419C18.8139 2.09012 19.3306 2.18868 19.816 2.43597C20.5686 2.81947 21.1805 3.43139 21.564 4.18404C21.8113 4.66937 21.9099 5.18608 21.9558 5.74817C22 6.28936 22 6.95372 22 7.75868V11.2413C22 12.0463 22 12.7106 21.9558 13.2518C21.9099 13.8139 21.8113 14.3306 21.564 14.816C21.1805 15.5686 20.5686 16.1805 19.816 16.564C19.3306 16.8113 18.8139 16.9099 18.2518 16.9558C17.8906 16.9853 17.4745 16.9951 16.9984 16.9984C16.9951 17.4745 16.9853 17.8906 16.9558 18.2518C16.9099 18.8139 16.8113 19.3306 16.564 19.816C16.1805 20.5686 15.5686 21.1805 14.816 21.564C14.3306 21.8113 13.8139 21.9099 13.2518 21.9558C12.7106 22 12.0463 22 11.2413 22H7.75868C6.95372 22 6.28936 22 5.74818 21.9558C5.18608 21.9099 4.66937 21.8113 4.18404 21.564C3.43139 21.1805 2.81947 20.5686 2.43597 19.816C2.18868 19.3306 2.09012 18.8139 2.04419 18.2518C1.99998 17.7106 1.99999 17.0463 2 16.2413V12.7587C1.99999 11.9537 1.99998 11.2894 2.04419 10.7482C2.09012 10.1861 2.18868 9.66937 2.43597 9.18404C2.81947 8.43139 3.43139 7.81947 4.18404 7.43598C4.66937 7.18868 5.18608 7.09012 5.74817 7.04419C6.10939 7.01468 6.52548 7.00487 7.00162 7.00162C7.00487 6.52548 7.01468 6.10939 7.04419 5.74817C7.09012 5.18608 7.18868 4.66937 7.43598 4.18404C7.81947 3.43139 8.43139 2.81947 9.18404 2.43597C9.66937 2.18868 10.1861 2.09012 10.7482 2.04419C11.2894 1.99998 11.9537 1.99999 12.7587 2ZM9.00176 7L11.2413 7C12.0463 6.99999 12.7106 6.99998 13.2518 7.04419C13.8139 7.09012 14.3306 7.18868 14.816 7.43598C15.5686 7.81947 16.1805 8.43139 16.564 9.18404C16.8113 9.66937 16.9099 10.1861 16.9558 10.7482C17 11.2894 17 11.9537 17 12.7587V14.9982C17.4455 14.9951 17.7954 14.9864 18.089 14.9624C18.5274 14.9266 18.7516 14.8617 18.908 14.782C19.2843 14.5903 19.5903 14.2843 19.782 13.908C19.8617 13.7516 19.9266 13.5274 19.9624 13.089C19.9992 12.6389 20 12.0566 20 11.2V7.8C20 6.94342 19.9992 6.36113 19.9624 5.91104C19.9266 5.47262 19.8617 5.24842 19.782 5.09202C19.5903 4.7157 19.2843 4.40973 18.908 4.21799C18.7516 4.1383 18.5274 4.07337 18.089 4.03755C17.6389 4.00078 17.0566 4 16.2 4H12.8C11.9434 4 11.3611 4.00078 10.911 4.03755C10.4726 4.07337 10.2484 4.1383 10.092 4.21799C9.7157 4.40973 9.40973 4.7157 9.21799 5.09202C9.1383 5.24842 9.07337 5.47262 9.03755 5.91104C9.01357 6.20463 9.00489 6.55447 9.00176 7ZM5.91104 9.03755C5.47262 9.07337 5.24842 9.1383 5.09202 9.21799C4.7157 9.40973 4.40973 9.7157 4.21799 10.092C4.1383 10.2484 4.07337 10.4726 4.03755 10.911C4.00078 11.3611 4 11.9434 4 12.8V16.2C4 17.0566 4.00078 17.6389 4.03755 18.089C4.07337 18.5274 4.1383 18.7516 4.21799 18.908C4.40973 19.2843 4.7157 19.5903 5.09202 19.782C5.24842 19.8617 5.47262 19.9266 5.91104 19.9624C6.36113 19.9992 6.94342 20 7.8 20H11.2C12.0566 20 12.6389 19.9992 13.089 19.9624C13.5274 19.9266 13.7516 19.8617 13.908 19.782C14.2843 19.5903 14.5903 19.2843 14.782 18.908C14.8617 18.7516 14.9266 18.5274 14.9624 18.089C14.9992 17.6389 15 17.0566 15 16.2V12.8C15 11.9434 14.9992 11.3611 14.9624 10.911C14.9266 10.4726 14.8617 10.2484 14.782 10.092C14.5903 9.7157 14.2843 9.40973 13.908 9.21799C13.7516 9.1383 13.5274 9.07337 13.089 9.03755C12.6389 9.00078 12.0566 9 11.2 9H7.8C6.94342 9 6.36113 9.00078 5.91104 9.03755Z" fill="currentColor"/></svg>
                                                        {/if}
                                                </button>
                                        </Tooltip>

                                        <Tooltip content={$i18n.t('Download')}>
                                                <button
                                                        class="p-1.5 rounded-lg transition-colors text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 hover:text-gray-700 dark:hover:text-gray-200"
                                                        on:click={downloadPreview}
                                                        aria-label={$i18n.t('Download')}
                                                >
                                                        <svg class="size-6" width="24" height="24" viewBox="0 0 24 24" fill="currentColor" xmlns="http://www.w3.org/2000/svg"><path d="M12 3C12.5523 3 13 3.44772 13 4V12.5858L15.2929 10.2929C15.6834 9.90237 16.3166 9.90237 16.7071 10.2929C17.0976 10.6834 17.0976 11.3166 16.7071 11.7071L12.7071 15.7071C12.3166 16.0976 11.6834 16.0976 11.2929 15.7071L7.29289 11.7071C6.90237 11.3166 6.90237 10.6834 7.29289 10.2929C7.68342 9.90237 8.31658 9.90237 8.70711 10.2929L11 12.5858V4C11 3.44772 11.4477 3 12 3ZM4 14C4.55229 14 5 14.4477 5 15V15.2C5 16.0566 5.00078 16.6389 5.03755 17.089C5.07337 17.5274 5.1383 17.7516 5.21799 17.908C5.40973 18.2843 5.7157 18.5903 6.09202 18.782C6.24842 18.8617 6.47262 18.9266 6.91104 18.9624C7.36113 18.9992 7.94342 19 8.8 19H15.2C16.0566 19 16.6389 18.9992 17.089 18.9624C17.5274 18.9266 17.7516 18.8617 17.908 18.782C18.2843 18.5903 18.5903 18.2843 18.782 17.908C18.8617 17.7516 18.9266 17.5274 18.9624 17.089C18.9992 16.6389 19 16.0566 19 15.2V15C19 14.4477 19.4477 14 20 14C20.5523 14 21 14.4477 21 15V15.2413C21 16.0463 21 16.7106 20.9558 17.2518C20.9099 17.8139 20.8113 18.3306 20.564 18.816C20.1805 19.5686 19.5686 20.1805 18.816 20.564C18.3306 20.8113 17.8139 20.9099 17.2518 20.9558C16.7106 21 16.0463 21 15.2413 21H8.75868C7.95372 21 7.28936 21 6.74817 20.9558C6.18608 20.9099 5.66937 20.8113 5.18404 20.564C4.43139 20.1805 3.81947 19.5686 3.43597 18.816C3.18868 18.3306 3.09012 17.8139 3.04419 17.2518C2.99998 16.7106 2.99999 16.0463 3 15.2413L3 15C3 14.4477 3.44772 14 4 14Z" fill="currentColor"/></svg>
                                                </button>
                                        </Tooltip>
                                </div>
                        </div>

                        <div class="flex-1 min-h-0 w-full overflow-hidden">
                                {#if fullscreenShowCode}
                                        <div class="w-full h-full overflow-auto bg-[#f6f6f6] dark:bg-black">
                                                <pre class="hljs p-4 px-5 text-sm w-full"><code class="whitespace-pre">{@html hljs.highlightAuto(_code, ['xml', 'html', 'css', 'javascript']).value}</code></pre>
                                        </div>
                                {:else}
                                        <div class="w-full h-full bg-white">
                                                <iframe
                                                        title="Preview"
                                                        srcdoc={injectCsp(_code, $config?.ui?.iframe_csp ?? '')}
                                                        class="w-full h-full border-0 bg-white"
                                                        sandbox="allow-scripts allow-downloads{($settings?.iframeSandboxAllowForms ?? false)
                                                                ? ' allow-forms'
                                                                : ''}{($settings?.iframeSandboxAllowSameOrigin ?? false)
                                                                ? ' allow-same-origin'
                                                                : ''}"
                                                ></iframe>
                                        </div>
                                {/if}
                        </div>
                </div>
        {/if}
</div>
