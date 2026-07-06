<script lang="ts">
        import { getContext } from 'svelte';
        import { afterNavigate } from '$app/navigation';

        const i18n = getContext('i18n');

        export let modelId: string = '';
        export let inputValue: string = '';
        export let onSelect = (e) => {};

        // ─── Konfiguracja ────────────────────────────────────────────────────────────

        const SUGGESTIONS_API = 'https://staging-suggestions-s97i.encr.app/v1/chat/completions';
        const COUNT = 4;
        const TEMPERATURE = 0.9;
        const MAX_TOKENS = 800;

        function mapSuggestionModel(id: string): string {
                const lower = id.toLowerCase();
                if (lower.includes('gemma'))    return 'Gemma-Suggestions';
                if (lower.includes('mistral'))  return 'Mistral-Suggestions';
                if (lower.includes('tencent'))  return 'Tencent-Suggestions';
                if (lower.includes('deepseek')) return 'Deepseek-Suggestions';
                return 'Gemma-Suggestions';
        }

        // ─── Parsowanie obiektów z tekstu ─────────────────────────────────────────────

        type PromptSuggestion = { title: [string, string]; content: string };

        function extractObjects(text: string, fromIndex: number): { items: PromptSuggestion[]; nextIndex: number } {
                const items: PromptSuggestion[] = [];
                let i = fromIndex;

                while (i < text.length) {
                        if (text[i] !== '{') { i++; continue; }

                        let depth = 0;
                        let inStr = false;
                        let esc = false;
                        const start = i;

                        while (i < text.length) {
                                const ch = text[i];
                                if (esc) { esc = false; }
                                else if (ch === '\\' && inStr) { esc = true; }
                                else if (ch === '"') { inStr = !inStr; }
                                else if (!inStr) {
                                        if (ch === '{') depth++;
                                        else if (ch === '}') {
                                                depth--;
                                                if (depth === 0) {
                                                        try {
                                                                const obj = JSON.parse(text.slice(start, i + 1));
                                                                if (obj?.title && Array.isArray(obj.title) && obj.title.length === 2 && obj?.content) {
                                                                        items.push(obj as PromptSuggestion);
                                                                        fromIndex = i + 1;
                                                                }
                                                        } catch (_) {}
                                                        break;
                                                }
                                        }
                                }
                                i++;
                        }

                        if (depth > 0) break; // obiekt niekompletny — czekamy na więcej chunków
                }

                return { items, nextIndex: fromIndex };
        }

        // ─── Stan komponentu ──────────────────────────────────────────────────────────

        let suggestions: PromptSuggestion[] = [];
        let loading = false;
        let currentAbort: AbortController | null = null;

        async function generate() {
                if (!modelId) return;

                // Anuluj poprzednie zapytanie jeśli trwa
                if (currentAbort) {
                        currentAbort.abort();
                }
                const abort = new AbortController();
                currentAbort = abort;

                suggestions = [];
                loading = true;

                try {
                        const res = await fetch(SUGGESTIONS_API, {
                                method: 'POST',
                                cache: 'no-store',
                                signal: abort.signal,
                                headers: { 'Content-Type': 'application/json' },
                                body: JSON.stringify({
                                        model: mapSuggestionModel(modelId),
                                        stream: true,
                                        temperature: TEMPERATURE,
                                        max_tokens: MAX_TOKENS,
                                        messages: [
                                                { role: 'user', content: 'generuj' }
                                        ]
                                })
                        });

                        if (!res.ok || !res.body) { loading = false; return; }

                        const reader = res.body.getReader();
                        const decoder = new TextDecoder();
                        let buffer = '';
                        let fullText = '';
                        let parsedIndex = 0;

                        while (true) {
                                const { done, value } = await reader.read();
                                if (done) break;

                                buffer += decoder.decode(value, { stream: true });
                                const lines = buffer.split('\n');
                                buffer = lines.pop() ?? '';

                                for (const line of lines) {
                                        const trimmed = line.trim();
                                        if (!trimmed.startsWith('data:')) continue;

                                        const payload = trimmed.slice(5).trim();
                                        if (!payload || payload === '[DONE]') continue;

                                        try {
                                                const json = JSON.parse(payload);
                                                const delta =
                                                        json?.choices?.[0]?.delta?.content ??
                                                        json?.choices?.[0]?.message?.content ??
                                                        '';
                                                if (delta) {
                                                        fullText += delta;
                                                        const { items, nextIndex } = extractObjects(fullText, parsedIndex);
                                                        parsedIndex = nextIndex;
                                                        if (items.length > 0) {
                                                                suggestions = [...suggestions, ...items];
                                                        }
                                                }
                                        } catch (_) {}
                                }
                        }
                } catch (err: any) {
                        if (err?.name === 'AbortError') return; // celowo anulowane
                }

                if (!abort.signal.aborted) {
                        loading = false;
                        currentAbort = null;
                }
        }

        $: if (modelId) generate();

        afterNavigate(() => generate());
</script>

{#if !inputValue?.trim()}
        <!-- Desktop layout -->
        <div class="hidden lg:flex flex-row flex-nowrap gap-2">
                {#each suggestions as s}
                        <button
                                class="flex-1 min-w-0 text-left text-sm px-3.5 py-2.5 rounded-xl bg-[#f4f4f4] dark:bg-gray-850 hover:bg-gray-200 dark:hover:bg-gray-800 transition-colors"
                                on:click={() => onSelect(s.content)}
                        >
                                <div class="font-medium truncate">{s.title[0]}</div>
                                <div class="text-gray-500 dark:text-gray-400 truncate text-xs">{s.title[1]}</div>
                        </button>
                {/each}
                {#each { length: Math.max(0, COUNT - suggestions.length) } as _, i}
                        {#if loading}
                                <div
                                        class="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#f4f4f4] dark:bg-gray-850 animate-pulse"
                                        style="animation-delay: {i * 55}ms"
                                >
                                        <div class="h-3.5 bg-neutral-300 dark:bg-neutral-700 rounded-full w-3/4 mb-1.5"></div>
                                        <div class="h-2.5 bg-neutral-300 dark:bg-neutral-700 rounded-full w-1/2"></div>
                                </div>
                        {/if}
                {/each}
        </div>
        <div class="hidden lg:flex justify-end mt-2">
                <button
                        class="text-xs text-gray-400 hover:text-gray-600 dark:hover:text-gray-300 flex items-center gap-1 transition-colors"
                        on:click={generate}
                >
                        <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="currentColor" class="size-3.5">
                                <path fill-rule="evenodd" d="M15.312 11.424a5.5 5.5 0 0 1-9.201 2.466l-.312-.311h2.433a.75.75 0 0 0 0-1.5H3.989a.75.75 0 0 0-.75.75v4.242a.75.75 0 0 0 1.5 0v-2.43l.31.31a7 7 0 0 0 11.712-3.138.75.75 0 0 0-1.449-.389Zm1.23-3.723a.75.75 0 0 0 .219-.53V2.929a.75.75 0 0 0-1.5 0V5.36l-.31-.31A7 7 0 0 0 3.239 8.188a.75.75 0 1 0 1.448.389A5.5 5.5 0 0 1 13.89 6.11l.311.31h-2.432a.75.75 0 0 0 0 1.5h4.243a.75.75 0 0 0 .53-.219Z" clip-rule="evenodd" />
                        </svg>
                        {$i18n.t('Reload')}
                </button>
        </div>

        <!-- Mobile layout: horizontal scroll -->
        <div class="lg:hidden flex flex-row flex-nowrap gap-2 overflow-x-auto pb-1 scrollbar-none">
                {#each suggestions as s}
                        <button
                                class="shrink-0 w-36 text-left text-sm px-3.5 py-3 rounded-2xl bg-[#f4f4f4] dark:bg-gray-850 active:bg-gray-200 dark:active:bg-gray-800 transition-colors"
                                on:click={() => onSelect(s.content)}
                        >
                                <div class="font-semibold text-gray-900 dark:text-white leading-snug truncate">{s.title[0]}</div>
                                <div class="text-gray-500 dark:text-gray-400 text-xs mt-0.5 truncate leading-snug">{s.title[1]}</div>
                        </button>
                {/each}
                {#each { length: Math.max(0, COUNT - suggestions.length) } as _, i}
                        {#if loading}
                                <div
                                        class="shrink-0 w-36 px-3.5 py-3 rounded-2xl bg-[#f4f4f4] dark:bg-gray-850 animate-pulse"
                                        style="animation-delay: {i * 55}ms"
                                >
                                        <div class="h-3 bg-neutral-300 dark:bg-neutral-700 rounded-full w-3/4 mb-2"></div>
                                        <div class="h-2.5 bg-neutral-300 dark:bg-neutral-700 rounded-full w-1/2"></div>
                                </div>
                        {/if}
                {/each}
        </div>
{/if}
