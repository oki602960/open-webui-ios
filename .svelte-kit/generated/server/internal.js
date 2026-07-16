
import root from '../root.js';
import { set_building, set_prerendering } from '$app/env/internal';
import { set_assets } from '$app/paths/internal/server';
import { set_manifest, set_read_implementation } from '__sveltekit/server';
import { set_private_env, set_public_env } from '../../../node_modules/@sveltejs/kit/src/runtime/shared-server.js';
import error from '../shared/error-template.js';

export const options = {
	app_template_contains_nonce: false,
	async: false,
	csp: {"mode":"auto","directives":{"upgrade-insecure-requests":false,"block-all-mixed-content":false},"reportOnly":{"upgrade-insecure-requests":false,"block-all-mixed-content":false}},
	csrf_check_origin: true,
	csrf_trusted_origins: [],
	embedded: false,
	env_public_prefix: 'PUBLIC_',
	env_private_prefix: '',
	hash_routing: false,
	hooks: null, // added lazily, via `get_hooks`
	preload_strategy: "modulepreload",
	root,
	service_worker: false,
	service_worker_options: undefined,
	server_error_boundaries: false,
	templates: {
		app: ({ head, body, assets, nonce, env }) => "<!doctype html>\n<html lang=\"en\">\n        <head>\n                <meta charset=\"utf-8\" />\n                <link rel=\"icon\" type=\"image/png\" href=\"/static/favicon.png\" crossorigin=\"use-credentials\" />\n                <link\n                        rel=\"icon\"\n                        type=\"image/png\"\n                        href=\"/static/favicon-96x96.png\"\n                        sizes=\"96x96\"\n                        crossorigin=\"use-credentials\"\n                />\n                <link\n                        rel=\"icon\"\n                        type=\"image/svg+xml\"\n                        href=\"/static/favicon.svg\"\n                        crossorigin=\"use-credentials\"\n                />\n                <link rel=\"shortcut icon\" href=\"/static/favicon.ico\" crossorigin=\"use-credentials\" />\n                <link\n                        rel=\"apple-touch-icon\"\n                        sizes=\"180x180\"\n                        href=\"/static/apple-touch-icon.png\"\n                        crossorigin=\"use-credentials\"\n                />\n                <link rel=\"manifest\" href=\"/manifest.json\" crossorigin=\"use-credentials\" />\n                <meta\n                        name=\"viewport\"\n                        content=\"width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, interactive-widget=resizes-content\"\n                />\n                <meta name=\"theme-color\" content=\"#171717\" />\n                <meta name=\"robots\" content=\"noindex,nofollow\" />\n\n                <script src=\"/static/loader.js\" defer crossorigin=\"use-credentials\"></script>\n                <link rel=\"stylesheet\" href=\"/static/custom.css\" crossorigin=\"use-credentials\" />\n\n                <script>\n                        function resizeIframe(obj) {\n                                obj.style.height = obj.contentWindow.document.documentElement.scrollHeight + 'px';\n                        }\n                </script>\n\n                <script>\n                        // Detect iOS (iPhone/iPad/iPod) and mark the html element so CSS can\n                        // disable safe-area insets — Android keeps them.\n                        (function () {\n                                var ua = navigator.userAgent || '';\n                                var isIos = /iphone|ipad|ipod/i.test(ua);\n                                if (isIos) {\n                                        document.documentElement.classList.add('ios');\n                                }\n                        })();\n                </script>\n\n                <script>\n                        // On page load or when changing themes, best to add inline in `head` to avoid FOUC\n                        (() => {\n                                const metaThemeColorTag = document.querySelector('meta[name=\"theme-color\"]');\n                                const prefersDarkTheme = window.matchMedia('(prefers-color-scheme: dark)').matches;\n\n                                if (!localStorage?.theme) {\n                                        localStorage.theme = 'system';\n                                }\n\n                                if (localStorage.theme === 'system') {\n                                        document.documentElement.classList.add(prefersDarkTheme ? 'dark' : 'light');\n                                        metaThemeColorTag.setAttribute('content', prefersDarkTheme ? '#171717' : '#ffffff');\n                                } else if (localStorage.theme === 'oled-dark') {\n                                        document.documentElement.style.setProperty('--color-gray-800', '#101010');\n                                        document.documentElement.style.setProperty('--color-gray-850', '#050505');\n                                        document.documentElement.style.setProperty('--color-gray-900', '#000000');\n                                        document.documentElement.style.setProperty('--color-gray-950', '#000000');\n                                        document.documentElement.classList.add('dark');\n                                        metaThemeColorTag.setAttribute('content', '#000000');\n                                } else if (localStorage.theme === 'light') {\n                                        document.documentElement.classList.add('light');\n                                        metaThemeColorTag.setAttribute('content', '#ffffff');\n                                } else if (localStorage.theme === 'her') {\n                                        document.documentElement.classList.add('her');\n                                        metaThemeColorTag.setAttribute('content', '#983724');\n                                } else {\n                                        document.documentElement.classList.add('dark');\n                                        metaThemeColorTag.setAttribute('content', '#171717');\n                                }\n\n                                window.matchMedia('(prefers-color-scheme: dark)').addListener((e) => {\n                                        if (localStorage.theme === 'system') {\n                                                if (e.matches) {\n                                                        document.documentElement.classList.add('dark');\n                                                        document.documentElement.classList.remove('light');\n                                                        metaThemeColorTag.setAttribute('content', '#171717');\n                                                } else {\n                                                        document.documentElement.classList.add('light');\n                                                        document.documentElement.classList.remove('dark');\n                                                        metaThemeColorTag.setAttribute('content', '#ffffff');\n                                                }\n                                        }\n                                });\n                        })();\n                </script>\n\n                <title>Open WebUI</title>\n\n                " + head + "\n        </head>\n\n        <body data-sveltekit-preload-data=\"hover\">\n                <div id=\"splash-screen\" class=\"splash-screen\">\n                        <div class=\"splash-screen-spinner\"></div>\n                </div>\n\n                <div style=\"display: contents\">" + body + "</div>\n\n        </body>\n\n        <style type=\"text/css\" nonce=\"\">\n                html {\n                        overflow-y: hidden !important;\n                        overscroll-behavior-y: none;\n                }\n\n                .splash-screen {\n                        position: fixed;\n                        inset: 0;\n                        z-index: 9999;\n                        display: flex;\n                        flex-direction: column;\n                        align-items: center;\n                        justify-content: center;\n                        gap: 1rem;\n                        background-color: #ffffff;\n                }\n\n                html.dark .splash-screen {\n                        background-color: #171717;\n                }\n\n                .splash-screen-logo {\n                        width: 3rem;\n                        height: 3rem;\n                        border-radius: 0.75rem;\n                        animation: splash-screen-pulse 1.6s ease-in-out infinite;\n                }\n\n                .splash-screen-spinner {\n                        width: 1.5rem;\n                        height: 1.5rem;\n                        border-radius: 9999px;\n                        border: 2px solid rgba(120, 120, 120, 0.3);\n                        border-top-color: rgba(120, 120, 120, 0.9);\n                        animation: splash-screen-spin 0.8s linear infinite;\n                }\n\n                @keyframes splash-screen-pulse {\n                        0%,\n                        100% {\n                                opacity: 1;\n                        }\n                        50% {\n                                opacity: 0.55;\n                        }\n                }\n\n                @keyframes splash-screen-spin {\n                        to {\n                                transform: rotate(360deg);\n                        }\n                }\n\n                .splash-screen-hidden {\n                        opacity: 0;\n                        pointer-events: none;\n                        transition: opacity 0.2s ease-out;\n                }\n        </style>\n</html>\n",
		error
	},
	version_hash: "1ra17mg"
};

export async function get_hooks() {
	let handle;
	let handleFetch;
	let handleError;
	let handleValidationError;
	let init;
	

	let reroute;
	let transport;
	

	return {
		handle,
		handleFetch,
		handleError,
		handleValidationError,
		init,
		reroute,
		transport
	};
}

export { set_assets, set_building, set_manifest, set_prerendering, set_private_env, set_public_env, set_read_implementation };
