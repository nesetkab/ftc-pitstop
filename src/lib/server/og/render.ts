import { initWasm, Resvg } from '@resvg/resvg-wasm';
import resvgWasm from '@resvg/resvg-wasm/index_bg.wasm';
import satori, { init as initSatori } from 'satori/standalone';
import layoutWasm from 'satori/layout.wasm';
import { OG_SIZE, type OgNode } from '#lib/server/og/cards.ts';
import { OG_FONTS } from '#lib/server/og/fonts.ts';

let ready: Promise<unknown> | null = null;

function prepare(): Promise<unknown> {
	ready ??= Promise.all([initWasm(resvgWasm), initSatori(layoutWasm)]).catch((error: unknown) => {
		ready = null;
		throw error;
	});
	return ready;
}

export async function renderPng(node: OgNode): Promise<Uint8Array<ArrayBuffer>> {
	await prepare();
	const svg = await satori(node as Parameters<typeof satori>[0], { ...OG_SIZE, fonts: OG_FONTS });
	const png = new Resvg(svg, { fitTo: { mode: 'width', value: OG_SIZE.width } }).render().asPng();
	return new Uint8Array(png);
}
