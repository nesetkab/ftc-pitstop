import { readFileSync } from 'node:fs';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import adapter from '@sveltejs/adapter-cloudflare';
import { sveltekit } from '@sveltejs/kit/vite';
import { cspDirectives } from './src/lib/server/csp.ts';

const appHtml = readFileSync(new URL('./src/app.html', import.meta.url), 'utf8');
const testing = Boolean(process.env.VITEST);

const workerdStandIns: Plugin = {
	name: 'workerd-stand-ins',
	enforce: 'pre',
	resolveId: {
		filter: { id: /^cloudflare:workers$/ },
		handler: () => '\0cloudflare:workers'
	},
	load: {
		filter: { id: [/^\0cloudflare:workers$/, /\.wasm$/] },
		handler: (id) =>
			id.endsWith('.wasm')
				? `import { readFileSync } from 'node:fs';\nexport default new WebAssembly.Module(readFileSync(${JSON.stringify(id)}));`
				: 'export function waitUntil() {}'
	}
};

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true,
				experimental: { async: true }
			},
			adapter: testing ? undefined : adapter(),
			csp: { mode: 'hash', directives: cspDirectives(appHtml) },
			csrf: { trustedOrigins: [] },
			serviceWorker: { register: false },
			experimental: { remoteFunctions: true }
		}),
		testing && workerdStandIns
	],
	test: {
		expect: { requireAssertions: true },
		coverage: {
			provider: 'v8',
			include: ['src/lib/**/*.ts'],
			exclude: ['src/lib/**/*.{test,spec}.ts']
		},
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'client',
					environment: 'jsdom',
					pool: 'vmThreads',
					include: ['src/**/*.svelte.{test,spec}.{js,ts}'],
					exclude: ['src/lib/server/**'],
					setupFiles: ['./vitest-setup-client.ts']
				},
				resolve: { conditions: ['browser'] }
			},
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					server: { deps: { inline: [/\.wasm$/] } },
					include: ['src/**/*.{test,spec}.{js,ts}', 'tests/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
