
// this file is generated — do not edit it


/// <reference types="@sveltejs/kit" />

/**
 * This module provides access to environment variables that are injected _statically_ into your bundle at build time and are limited to _private_ access.
 * 
 * |         | Runtime                                                                    | Build time                                                               |
 * | ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
 * | Private | [`$env/dynamic/private`](https://svelte.dev/docs/kit/$env-dynamic-private) | [`$env/static/private`](https://svelte.dev/docs/kit/$env-static-private) |
 * | Public  | [`$env/dynamic/public`](https://svelte.dev/docs/kit/$env-dynamic-public)   | [`$env/static/public`](https://svelte.dev/docs/kit/$env-static-public)   |
 * 
 * Static environment variables are [loaded by Vite](https://vitejs.dev/guide/env-and-mode.html#env-files) from `.env` files and `process.env` at build time and then statically injected into your bundle at build time, enabling optimisations like dead code elimination.
 * 
 * **_Private_ access:**
 * 
 * - This module cannot be imported into client-side code
 * - This module only includes variables that _do not_ begin with [`config.kit.env.publicPrefix`](https://svelte.dev/docs/kit/configuration#env) _and do_ start with [`config.kit.env.privatePrefix`](https://svelte.dev/docs/kit/configuration#env) (if configured)
 * 
 * For example, given the following build time environment:
 * 
 * ```env
 * ENVIRONMENT=production
 * PUBLIC_BASE_URL=http://site.com
 * ```
 * 
 * With the default `publicPrefix` and `privatePrefix`:
 * 
 * ```ts
 * import { ENVIRONMENT, PUBLIC_BASE_URL } from '$env/static/private';
 * 
 * console.log(ENVIRONMENT); // => "production"
 * console.log(PUBLIC_BASE_URL); // => throws error during build
 * ```
 * 
 * The above values will be the same _even if_ different values for `ENVIRONMENT` or `PUBLIC_BASE_URL` are set at runtime, as they are statically replaced in your code with their build time values.
 */
declare module '$env/static/private' {
	export const NODE_ENV: string;
	export const depsHostHostPropagated: string;
	export const npm_package_engines_node: string;
	export const nativeBuildInputs: string;
	export const OLDPWD: string;
	export const REPL_SLUG: string;
	export const npm_node_execpath: string;
	export const __structuredAttrs: string;
	export const REPL_PUBKEYS: string;
	export const UV_PYTHON_DOWNLOADS: string;
	export const npm_config_registry: string;
	export const npm_config_global_prefix: string;
	export const depsBuildTargetPropagated: string;
	export const CC: string;
	export const npm_config_node_gyp: string;
	export const PATH: string;
	export const npm_config_noproxy: string;
	export const OBJDUMP: string;
	export const RANLIB: string;
	export const POETRY_DOWNLOAD_WITH_CURL: string;
	export const REPLIT_HELIUM_ENABLED: string;
	export const propagatedBuildInputs: string;
	export const REPL_IDENTITY_KEY: string;
	export const XDG_DATA_DIRS: string;
	export const REPLIT_LD_LIBRARY_PATH: string;
	export const PGHOST: string;
	export const PYTHONUSERBASE: string;
	export const REPL_ORG_TYPE: string;
	export const OBJCOPY: string;
	export const depsBuildTarget: string;
	export const out: string;
	export const REPLIT_PID2: string;
	export const REPLIT_RUN_PATH: string;
	export const npm_execpath: string;
	export const npm_package_json: string;
	export const REPLIT_CONNECTORS_HOSTNAME: string;
	export const preferLocalBuild: string;
	export const LOCALE_ARCHIVE: string;
	export const buildInputs: string;
	export const HISTFILESIZE: string;
	export const LIBGL_DRIVERS_PATH: string;
	export const REPLIT_ASKPASS_PID2_SESSION: string;
	export const REPLIT_USERID: string;
	export const UV_PYTHON_PREFERENCE: string;
	export const PAGER: string;
	export const PIP_CONFIG_FILE: string;
	export const NIX_CC: string;
	export const system: string;
	export const NIX_PATH: string;
	export const REPLIT_ARTIFACT_ROUTER: string;
	export const STRIP: string;
	export const npm_lifecycle_event: string;
	export const REPLIT_SESSION: string;
	export const npm_package_engines_npm: string;
	export const HOST_PATH: string;
	export const npm_config_globalconfig: string;
	export const GIT_CONFIG_GLOBAL: string;
	export const NPM_CONFIG_REGISTRY: string;
	export const depsTargetTargetPropagated: string;
	export const NIX_LDFLAGS: string;
	export const DOCKER_CONFIG: string;
	export const REPLIT_CLI: string;
	export const EDITOR: string;
	export const outputs: string;
	export const NIX_CC_WRAPPER_TARGET_HOST_x86_64_unknown_linux_gnu: string;
	export const REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE: string;
	export const npm_config_local_prefix: string;
	export const npm_package_name: string;
	export const COLOR: string;
	export const SOURCE_DATE_EPOCH: string;
	export const buildPhase: string;
	export const REPL_ORG_ID: string;
	export const CONFIG_SHELL: string;
	export const REPLIT_SEMGREP_RUNTIME_PATH: string;
	export const depsTargetTarget: string;
	export const npm_config_userconfig: string;
	export const SVELTEKIT_FORK: string;
	export const PIP_TRUSTED_HOST: string;
	export const DATABASE_URL: string;
	export const REPL_ID: string;
	export const GIT_PAGER: string;
	export const mesonFlags: string;
	export const POETRY_PIP_FROM_PATH: string;
	export const REPLIT_BASHRC: string;
	export const YARN_NPM_REGISTRY_SERVER: string;
	export const REPL_OWNER: string;
	export const NIXPKGS_ALLOW_UNFREE: string;
	export const POETRY_PIP_USE_PIP_CACHE: string;
	export const SHLVL: string;
	export const REPLIT_CLUSTER: string;
	export const HISTCONTROL: string;
	export const npm_config_npm_version: string;
	export const REPLIT_DB_URL: string;
	export const REPLIT_USER: string;
	export const GIT_TERMINAL_PROMPT: string;
	export const POETRY_PIP_NO_PREFIX: string;
	export const PIP_INDEX_URL: string;
	export const PGUSER: string;
	export const REPLIT_LD_AUDIT: string;
	export const configureFlags: string;
	export const stdenv: string;
	export const REPL_ORG_IS_ENTERPRISE: string;
	export const POETRY_USE_USER_SITE: string;
	export const HISTSIZE: string;
	export const POETRY_PIP_NO_ISOLATE: string;
	export const REPLIT_RIPPKGS_INDICES: string;
	export const UV_PROJECT_ENVIRONMENT: string;
	export const npm_config_init_module: string;
	export const PWD: string;
	export const PGPASSWORD: string;
	export const builder: string;
	export const NIX_BUILD_CORES: string;
	export const __EGL_VENDOR_LIBRARY_FILENAMES: string;
	export const depsHostHost: string;
	export const PROMPT_DIRTRIM: string;
	export const COLORTERM: string;
	export const PYTHONPATH: string;
	export const shellHook: string;
	export const REPLIT_DOMAINS: string;
	export const XDG_CONFIG_HOME: string;
	export const LD_AUDIT: string;
	export const npm_config_user_agent: string;
	export const XDG_CACHE_HOME: string;
	export const NIX_ENFORCE_NO_NATIVE: string;
	export const PGPORT: string;
	export const REPLIT_PYTHON_LD_LIBRARY_PATH: string;
	export const doInstallCheck: string;
	export const REPLIT_PYTHONPATH: string;
	export const GLIBC_TUNABLES: string;
	export const NIX_BUILD_TOP: string;
	export const LD: string;
	export const NIX_HARDENING_ENABLE: string;
	export const NIX_BINTOOLS: string;
	export const LANG: string;
	export const CXX: string;
	export const doCheck: string;
	export const CONNECTORS_HOSTNAME: string;
	export const HISTFILE: string;
	export const NIX_PS1: string;
	export const npm_package_version: string;
	export const NIX_BINTOOLS_WRAPPER_TARGET_HOST_x86_64_unknown_linux_gnu: string;
	export const depsBuildBuild: string;
	export const GOSUMDB: string;
	export const REPL_HOME: string;
	export const cmakeFlags: string;
	export const NM: string;
	export const PGDATABASE: string;
	export const STRINGS: string;
	export const XDG_DATA_HOME: string;
	export const GIT_EDITOR: string;
	export const REPLIT_CONTAINER: string;
	export const GIT_ASKPASS: string;
	export const REPLIT_USER_RUN: string;
	export const POETRY_CACHE_DIR: string;
	export const INIT_CWD: string;
	export const npm_lifecycle_script: string;
	export const REPLIT_RTLD_LOADER: string;
	export const POETRY_VIRTUALENVS_CREATE: string;
	export const REPLIT_DEV_DOMAIN: string;
	export const patches: string;
	export const NODE: string;
	export const npm_config_cache: string;
	export const REPL_IDENTITY: string;
	export const TERM: string;
	export const NIX_STORE: string;
	export const SIZE: string;
	export const POETRY_INSTALLER_MODERN_INSTALLATION: string;
	export const HOME: string;
	export const propagatedNativeBuildInputs: string;
	export const NIX_CFLAGS_COMPILE: string;
	export const phases: string;
	export const npm_config_prefix: string;
	export const depsBuildBuildPropagated: string;
	export const REPL_IN_MICROVM: string;
	export const shell: string;
	export const npm_command: string;
	export const REPLIT_NIX_CHANNEL: string;
	export const REPL_LANGUAGE: string;
	export const strictDeps: string;
	export const REPL_OWNER_ID: string;
	export const SESSION_SECRET: string;
	export const REPLIT_EXPO_DEV_DOMAIN: string;
	export const POETRY_CONFIG_DIR: string;
	export const TZDIR: string;
	export const REPLIT_PID1_VERSION: string;
	export const YARN_REGISTRY: string;
	export const AR: string;
	export const READELF: string;
	export const AS: string;
	export const GOPROXY: string;
	export const __ETC_PROFILE_SOURCED: string;
	export const DISPLAY: string;
}

/**
 * This module provides access to environment variables that are injected _statically_ into your bundle at build time and are _publicly_ accessible.
 * 
 * |         | Runtime                                                                    | Build time                                                               |
 * | ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
 * | Private | [`$env/dynamic/private`](https://svelte.dev/docs/kit/$env-dynamic-private) | [`$env/static/private`](https://svelte.dev/docs/kit/$env-static-private) |
 * | Public  | [`$env/dynamic/public`](https://svelte.dev/docs/kit/$env-dynamic-public)   | [`$env/static/public`](https://svelte.dev/docs/kit/$env-static-public)   |
 * 
 * Static environment variables are [loaded by Vite](https://vitejs.dev/guide/env-and-mode.html#env-files) from `.env` files and `process.env` at build time and then statically injected into your bundle at build time, enabling optimisations like dead code elimination.
 * 
 * **_Public_ access:**
 * 
 * - This module _can_ be imported into client-side code
 * - **Only** variables that begin with [`config.kit.env.publicPrefix`](https://svelte.dev/docs/kit/configuration#env) (which defaults to `PUBLIC_`) are included
 * 
 * For example, given the following build time environment:
 * 
 * ```env
 * ENVIRONMENT=production
 * PUBLIC_BASE_URL=http://site.com
 * ```
 * 
 * With the default `publicPrefix` and `privatePrefix`:
 * 
 * ```ts
 * import { ENVIRONMENT, PUBLIC_BASE_URL } from '$env/static/public';
 * 
 * console.log(ENVIRONMENT); // => throws error during build
 * console.log(PUBLIC_BASE_URL); // => "http://site.com"
 * ```
 * 
 * The above values will be the same _even if_ different values for `ENVIRONMENT` or `PUBLIC_BASE_URL` are set at runtime, as they are statically replaced in your code with their build time values.
 */
declare module '$env/static/public' {
	
}

/**
 * This module provides access to environment variables set _dynamically_ at runtime and that are limited to _private_ access.
 * 
 * |         | Runtime                                                                    | Build time                                                               |
 * | ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
 * | Private | [`$env/dynamic/private`](https://svelte.dev/docs/kit/$env-dynamic-private) | [`$env/static/private`](https://svelte.dev/docs/kit/$env-static-private) |
 * | Public  | [`$env/dynamic/public`](https://svelte.dev/docs/kit/$env-dynamic-public)   | [`$env/static/public`](https://svelte.dev/docs/kit/$env-static-public)   |
 * 
 * Dynamic environment variables are defined by the platform you're running on. For example if you're using [`adapter-node`](https://github.com/sveltejs/kit/tree/main/packages/adapter-node) (or running [`vite preview`](https://svelte.dev/docs/kit/cli)), this is equivalent to `process.env`.
 * 
 * **_Private_ access:**
 * 
 * - This module cannot be imported into client-side code
 * - This module includes variables that _do not_ begin with [`config.kit.env.publicPrefix`](https://svelte.dev/docs/kit/configuration#env) _and do_ start with [`config.kit.env.privatePrefix`](https://svelte.dev/docs/kit/configuration#env) (if configured)
 * 
 * > [!NOTE] In `dev`, `$env/dynamic` includes environment variables from `.env`. In `prod`, this behavior will depend on your adapter.
 * 
 * > [!NOTE] To get correct types, environment variables referenced in your code should be declared (for example in an `.env` file), even if they don't have a value until the app is deployed:
 * >
 * > ```env
 * > MY_FEATURE_FLAG=
 * > ```
 * >
 * > You can override `.env` values from the command line like so:
 * >
 * > ```sh
 * > MY_FEATURE_FLAG="enabled" npm run dev
 * > ```
 * 
 * For example, given the following runtime environment:
 * 
 * ```env
 * ENVIRONMENT=production
 * PUBLIC_BASE_URL=http://site.com
 * ```
 * 
 * With the default `publicPrefix` and `privatePrefix`:
 * 
 * ```ts
 * import { env } from '$env/dynamic/private';
 * 
 * console.log(env.ENVIRONMENT); // => "production"
 * console.log(env.PUBLIC_BASE_URL); // => undefined
 * ```
 */
declare module '$env/dynamic/private' {
	export const env: {
		NODE_ENV: string;
		depsHostHostPropagated: string;
		npm_package_engines_node: string;
		nativeBuildInputs: string;
		OLDPWD: string;
		REPL_SLUG: string;
		npm_node_execpath: string;
		__structuredAttrs: string;
		REPL_PUBKEYS: string;
		UV_PYTHON_DOWNLOADS: string;
		npm_config_registry: string;
		npm_config_global_prefix: string;
		depsBuildTargetPropagated: string;
		CC: string;
		npm_config_node_gyp: string;
		PATH: string;
		npm_config_noproxy: string;
		OBJDUMP: string;
		RANLIB: string;
		POETRY_DOWNLOAD_WITH_CURL: string;
		REPLIT_HELIUM_ENABLED: string;
		propagatedBuildInputs: string;
		REPL_IDENTITY_KEY: string;
		XDG_DATA_DIRS: string;
		REPLIT_LD_LIBRARY_PATH: string;
		PGHOST: string;
		PYTHONUSERBASE: string;
		REPL_ORG_TYPE: string;
		OBJCOPY: string;
		depsBuildTarget: string;
		out: string;
		REPLIT_PID2: string;
		REPLIT_RUN_PATH: string;
		npm_execpath: string;
		npm_package_json: string;
		REPLIT_CONNECTORS_HOSTNAME: string;
		preferLocalBuild: string;
		LOCALE_ARCHIVE: string;
		buildInputs: string;
		HISTFILESIZE: string;
		LIBGL_DRIVERS_PATH: string;
		REPLIT_ASKPASS_PID2_SESSION: string;
		REPLIT_USERID: string;
		UV_PYTHON_PREFERENCE: string;
		PAGER: string;
		PIP_CONFIG_FILE: string;
		NIX_CC: string;
		system: string;
		NIX_PATH: string;
		REPLIT_ARTIFACT_ROUTER: string;
		STRIP: string;
		npm_lifecycle_event: string;
		REPLIT_SESSION: string;
		npm_package_engines_npm: string;
		HOST_PATH: string;
		npm_config_globalconfig: string;
		GIT_CONFIG_GLOBAL: string;
		NPM_CONFIG_REGISTRY: string;
		depsTargetTargetPropagated: string;
		NIX_LDFLAGS: string;
		DOCKER_CONFIG: string;
		REPLIT_CLI: string;
		EDITOR: string;
		outputs: string;
		NIX_CC_WRAPPER_TARGET_HOST_x86_64_unknown_linux_gnu: string;
		REPLIT_PLAYWRIGHT_CHROMIUM_EXECUTABLE: string;
		npm_config_local_prefix: string;
		npm_package_name: string;
		COLOR: string;
		SOURCE_DATE_EPOCH: string;
		buildPhase: string;
		REPL_ORG_ID: string;
		CONFIG_SHELL: string;
		REPLIT_SEMGREP_RUNTIME_PATH: string;
		depsTargetTarget: string;
		npm_config_userconfig: string;
		SVELTEKIT_FORK: string;
		PIP_TRUSTED_HOST: string;
		DATABASE_URL: string;
		REPL_ID: string;
		GIT_PAGER: string;
		mesonFlags: string;
		POETRY_PIP_FROM_PATH: string;
		REPLIT_BASHRC: string;
		YARN_NPM_REGISTRY_SERVER: string;
		REPL_OWNER: string;
		NIXPKGS_ALLOW_UNFREE: string;
		POETRY_PIP_USE_PIP_CACHE: string;
		SHLVL: string;
		REPLIT_CLUSTER: string;
		HISTCONTROL: string;
		npm_config_npm_version: string;
		REPLIT_DB_URL: string;
		REPLIT_USER: string;
		GIT_TERMINAL_PROMPT: string;
		POETRY_PIP_NO_PREFIX: string;
		PIP_INDEX_URL: string;
		PGUSER: string;
		REPLIT_LD_AUDIT: string;
		configureFlags: string;
		stdenv: string;
		REPL_ORG_IS_ENTERPRISE: string;
		POETRY_USE_USER_SITE: string;
		HISTSIZE: string;
		POETRY_PIP_NO_ISOLATE: string;
		REPLIT_RIPPKGS_INDICES: string;
		UV_PROJECT_ENVIRONMENT: string;
		npm_config_init_module: string;
		PWD: string;
		PGPASSWORD: string;
		builder: string;
		NIX_BUILD_CORES: string;
		__EGL_VENDOR_LIBRARY_FILENAMES: string;
		depsHostHost: string;
		PROMPT_DIRTRIM: string;
		COLORTERM: string;
		PYTHONPATH: string;
		shellHook: string;
		REPLIT_DOMAINS: string;
		XDG_CONFIG_HOME: string;
		LD_AUDIT: string;
		npm_config_user_agent: string;
		XDG_CACHE_HOME: string;
		NIX_ENFORCE_NO_NATIVE: string;
		PGPORT: string;
		REPLIT_PYTHON_LD_LIBRARY_PATH: string;
		doInstallCheck: string;
		REPLIT_PYTHONPATH: string;
		GLIBC_TUNABLES: string;
		NIX_BUILD_TOP: string;
		LD: string;
		NIX_HARDENING_ENABLE: string;
		NIX_BINTOOLS: string;
		LANG: string;
		CXX: string;
		doCheck: string;
		CONNECTORS_HOSTNAME: string;
		HISTFILE: string;
		NIX_PS1: string;
		npm_package_version: string;
		NIX_BINTOOLS_WRAPPER_TARGET_HOST_x86_64_unknown_linux_gnu: string;
		depsBuildBuild: string;
		GOSUMDB: string;
		REPL_HOME: string;
		cmakeFlags: string;
		NM: string;
		PGDATABASE: string;
		STRINGS: string;
		XDG_DATA_HOME: string;
		GIT_EDITOR: string;
		REPLIT_CONTAINER: string;
		GIT_ASKPASS: string;
		REPLIT_USER_RUN: string;
		POETRY_CACHE_DIR: string;
		INIT_CWD: string;
		npm_lifecycle_script: string;
		REPLIT_RTLD_LOADER: string;
		POETRY_VIRTUALENVS_CREATE: string;
		REPLIT_DEV_DOMAIN: string;
		patches: string;
		NODE: string;
		npm_config_cache: string;
		REPL_IDENTITY: string;
		TERM: string;
		NIX_STORE: string;
		SIZE: string;
		POETRY_INSTALLER_MODERN_INSTALLATION: string;
		HOME: string;
		propagatedNativeBuildInputs: string;
		NIX_CFLAGS_COMPILE: string;
		phases: string;
		npm_config_prefix: string;
		depsBuildBuildPropagated: string;
		REPL_IN_MICROVM: string;
		shell: string;
		npm_command: string;
		REPLIT_NIX_CHANNEL: string;
		REPL_LANGUAGE: string;
		strictDeps: string;
		REPL_OWNER_ID: string;
		SESSION_SECRET: string;
		REPLIT_EXPO_DEV_DOMAIN: string;
		POETRY_CONFIG_DIR: string;
		TZDIR: string;
		REPLIT_PID1_VERSION: string;
		YARN_REGISTRY: string;
		AR: string;
		READELF: string;
		AS: string;
		GOPROXY: string;
		__ETC_PROFILE_SOURCED: string;
		DISPLAY: string;
		[key: `PUBLIC_${string}`]: undefined;
		[key: `${string}`]: string | undefined;
	}
}

/**
 * This module provides access to environment variables set _dynamically_ at runtime and that are _publicly_ accessible.
 * 
 * |         | Runtime                                                                    | Build time                                                               |
 * | ------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------ |
 * | Private | [`$env/dynamic/private`](https://svelte.dev/docs/kit/$env-dynamic-private) | [`$env/static/private`](https://svelte.dev/docs/kit/$env-static-private) |
 * | Public  | [`$env/dynamic/public`](https://svelte.dev/docs/kit/$env-dynamic-public)   | [`$env/static/public`](https://svelte.dev/docs/kit/$env-static-public)   |
 * 
 * Dynamic environment variables are defined by the platform you're running on. For example if you're using [`adapter-node`](https://github.com/sveltejs/kit/tree/main/packages/adapter-node) (or running [`vite preview`](https://svelte.dev/docs/kit/cli)), this is equivalent to `process.env`.
 * 
 * **_Public_ access:**
 * 
 * - This module _can_ be imported into client-side code
 * - **Only** variables that begin with [`config.kit.env.publicPrefix`](https://svelte.dev/docs/kit/configuration#env) (which defaults to `PUBLIC_`) are included
 * 
 * > [!NOTE] In `dev`, `$env/dynamic` includes environment variables from `.env`. In `prod`, this behavior will depend on your adapter.
 * 
 * > [!NOTE] To get correct types, environment variables referenced in your code should be declared (for example in an `.env` file), even if they don't have a value until the app is deployed:
 * >
 * > ```env
 * > MY_FEATURE_FLAG=
 * > ```
 * >
 * > You can override `.env` values from the command line like so:
 * >
 * > ```sh
 * > MY_FEATURE_FLAG="enabled" npm run dev
 * > ```
 * 
 * For example, given the following runtime environment:
 * 
 * ```env
 * ENVIRONMENT=production
 * PUBLIC_BASE_URL=http://example.com
 * ```
 * 
 * With the default `publicPrefix` and `privatePrefix`:
 * 
 * ```ts
 * import { env } from '$env/dynamic/public';
 * console.log(env.ENVIRONMENT); // => undefined, not public
 * console.log(env.PUBLIC_BASE_URL); // => "http://example.com"
 * ```
 * 
 * ```
 * 
 * ```
 */
declare module '$env/dynamic/public' {
	export const env: {
		[key: `PUBLIC_${string}`]: string | undefined;
	}
}
