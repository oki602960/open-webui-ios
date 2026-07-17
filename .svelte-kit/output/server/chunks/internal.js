import{r as o}from"./root.js";import"./server.js";let i=null;function p(t){i=t}function f(t){}let a={};function u(t){}function g(t){a=t}const l=({status:t,message:e})=>`<!doctype html>
<html lang="en">
	<head>
		<meta charset="utf-8" />
		<title>`+e+`</title>

		<style>
			body {
				--bg: white;
				--fg: #222;
				--divider: #ccc;
				background: var(--bg);
				color: var(--fg);
				font-family:
					system-ui,
					-apple-system,
					BlinkMacSystemFont,
					'Segoe UI',
					Roboto,
					Oxygen,
					Ubuntu,
					Cantarell,
					'Open Sans',
					'Helvetica Neue',
					sans-serif;
				display: flex;
				align-items: center;
				justify-content: center;
				height: 100vh;
				margin: 0;
			}

			.error {
				display: flex;
				align-items: center;
				max-width: 32rem;
				margin: 0 1rem;
			}

			.status {
				font-weight: 200;
				font-size: 3rem;
				line-height: 1;
				position: relative;
				top: -0.05rem;
			}

			.message {
				border-left: 1px solid var(--divider);
				padding: 0 0 0 1rem;
				margin: 0 0 0 1rem;
				min-height: 2.5rem;
				display: flex;
				align-items: center;
			}

			.message h1 {
				font-weight: 400;
				font-size: 1em;
				margin: 0;
			}

			@media (prefers-color-scheme: dark) {
				body {
					--bg: #222;
					--fg: #ddd;
					--divider: #666;
				}
			}
		</style>
	</head>
	<body>
		<div class="error">
			<span class="status">`+t+`</span>
			<div class="message">
				<h1>`+e+`</h1>
			</div>
		</div>
	</body>
</html>
`,v={app_template_contains_nonce:!1,async:!1,csp:{mode:"auto",directives:{"upgrade-insecure-requests":!1,"block-all-mixed-content":!1},reportOnly:{"upgrade-insecure-requests":!1,"block-all-mixed-content":!1}},csrf_check_origin:!0,csrf_trusted_origins:[],embedded:!1,env_public_prefix:"PUBLIC_",env_private_prefix:"",hash_routing:!1,hooks:null,preload_strategy:"modulepreload",root:o,service_worker:!1,service_worker_options:void 0,server_error_boundaries:!1,templates:{app:({head:t,body:e,assets:n,nonce:s,env:r})=>`<!doctype html>
<html lang="en">
        <head>
                <meta charset="utf-8" />
                <link rel="icon" type="image/png" href="/static/favicon.png" crossorigin="use-credentials" />
                <link
                        rel="icon"
                        type="image/png"
                        href="/static/favicon-96x96.png"
                        sizes="96x96"
                        crossorigin="use-credentials"
                />
                <link
                        rel="icon"
                        type="image/svg+xml"
                        href="/static/favicon.svg"
                        crossorigin="use-credentials"
                />
                <link rel="shortcut icon" href="/static/favicon.ico" crossorigin="use-credentials" />
                <link
                        rel="apple-touch-icon"
                        sizes="180x180"
                        href="/static/apple-touch-icon.png"
                        crossorigin="use-credentials"
                />
                <link rel="manifest" href="/manifest.json" crossorigin="use-credentials" />
                <meta
                        name="viewport"
                        content="width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover, interactive-widget=resizes-content"
                />
                <meta name="theme-color" content="#171717" />
                <meta name="robots" content="noindex,nofollow" />

                <script src="/static/loader.js" defer crossorigin="use-credentials"><\/script>
                <link rel="stylesheet" href="/static/custom.css" crossorigin="use-credentials" />

                <script>
                        function resizeIframe(obj) {
                                obj.style.height = obj.contentWindow.document.documentElement.scrollHeight + 'px';
                        }
                <\/script>

                <script>
                        // Detect iOS (iPhone/iPad/iPod) and:
                        //  1. Mark <html> with class "ios" so CSS can disable safe-area insets.
                        //  2. Switch the viewport interactive-widget from "resizes-content" to
                        //     "overlays-content" so the keyboard overlays the layout instead of
                        //     shrinking it. Without this, Safari shrinks the layout viewport when
                        //     the keyboard opens and auto-scrolls the overflow-y:auto wrapper,
                        //     pushing the header off-screen. Android is unaffected.
                        (function () {
                                var ua = navigator.userAgent || '';
                                var isIos = /iphone|ipad|ipod/i.test(ua);
                                if (isIos) {
                                        document.documentElement.classList.add('ios');
                                        var vp = document.querySelector('meta[name="viewport"]');
                                        if (vp) {
                                                vp.setAttribute(
                                                        'content',
                                                        vp.getAttribute('content').replace(
                                                                'interactive-widget=resizes-content',
                                                                'interactive-widget=overlays-content'
                                                        )
                                                );
                                        }
                                }
                        })();
                <\/script>

                <script>
                        // On page load or when changing themes, best to add inline in \`head\` to avoid FOUC
                        (() => {
                                const metaThemeColorTag = document.querySelector('meta[name="theme-color"]');
                                const prefersDarkTheme = window.matchMedia('(prefers-color-scheme: dark)').matches;

                                if (!localStorage?.theme) {
                                        localStorage.theme = 'system';
                                }

                                if (localStorage.theme === 'system') {
                                        document.documentElement.classList.add(prefersDarkTheme ? 'dark' : 'light');
                                        metaThemeColorTag.setAttribute('content', prefersDarkTheme ? '#171717' : '#ffffff');
                                } else if (localStorage.theme === 'oled-dark') {
                                        document.documentElement.style.setProperty('--color-gray-800', '#101010');
                                        document.documentElement.style.setProperty('--color-gray-850', '#050505');
                                        document.documentElement.style.setProperty('--color-gray-900', '#000000');
                                        document.documentElement.style.setProperty('--color-gray-950', '#000000');
                                        document.documentElement.classList.add('dark');
                                        metaThemeColorTag.setAttribute('content', '#000000');
                                } else if (localStorage.theme === 'light') {
                                        document.documentElement.classList.add('light');
                                        metaThemeColorTag.setAttribute('content', '#ffffff');
                                } else if (localStorage.theme === 'her') {
                                        document.documentElement.classList.add('her');
                                        metaThemeColorTag.setAttribute('content', '#983724');
                                } else {
                                        document.documentElement.classList.add('dark');
                                        metaThemeColorTag.setAttribute('content', '#171717');
                                }

                                window.matchMedia('(prefers-color-scheme: dark)').addListener((e) => {
                                        if (localStorage.theme === 'system') {
                                                if (e.matches) {
                                                        document.documentElement.classList.add('dark');
                                                        document.documentElement.classList.remove('light');
                                                        metaThemeColorTag.setAttribute('content', '#171717');
                                                } else {
                                                        document.documentElement.classList.add('light');
                                                        document.documentElement.classList.remove('dark');
                                                        metaThemeColorTag.setAttribute('content', '#ffffff');
                                                }
                                        }
                                });
                        })();
                <\/script>

                <title>Open WebUI</title>

                `+t+`
        </head>

        <body data-sveltekit-preload-data="hover">
                <div id="splash-screen" class="splash-screen">
                        <div class="splash-screen-spinner"></div>
                </div>

                <div style="display: contents">`+e+`</div>

        </body>

        <style type="text/css" nonce="">
                html {
                        overflow-y: hidden !important;
                        overscroll-behavior-y: none;
                }

                .splash-screen {
                        position: fixed;
                        inset: 0;
                        z-index: 9999;
                        display: flex;
                        flex-direction: column;
                        align-items: center;
                        justify-content: center;
                        gap: 1rem;
                        background-color: #ffffff;
                }

                html.dark .splash-screen {
                        background-color: #171717;
                }

                .splash-screen-logo {
                        width: 3rem;
                        height: 3rem;
                        border-radius: 0.75rem;
                        animation: splash-screen-pulse 1.6s ease-in-out infinite;
                }

                .splash-screen-spinner {
                        width: 1.5rem;
                        height: 1.5rem;
                        border-radius: 9999px;
                        border: 2px solid rgba(120, 120, 120, 0.3);
                        border-top-color: rgba(120, 120, 120, 0.9);
                        animation: splash-screen-spin 0.8s linear infinite;
                }

                @keyframes splash-screen-pulse {
                        0%,
                        100% {
                                opacity: 1;
                        }
                        50% {
                                opacity: 0.55;
                        }
                }

                @keyframes splash-screen-spin {
                        to {
                                transform: rotate(360deg);
                        }
                }

                .splash-screen-hidden {
                        opacity: 0;
                        pointer-events: none;
                        transition: opacity 0.2s ease-out;
                }
        </style>
</html>
`,error:l},version_hash:"bcnxwp"};async function y(){return{handle:void 0,handleFetch:void 0,handleError:void 0,handleValidationError:void 0,init:void 0,reroute:void 0,transport:void 0}}export{g as a,p as b,f as c,y as g,v as o,a as p,i as r,u as s};
