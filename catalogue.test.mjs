import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, mkdtemp, copyFile, rm } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { runInNewContext, Script } from 'node:vm';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.dirname(fileURLToPath(import.meta.url));
const catalogue = runInNewContext(`${await readFile(path.join(root, 'catalogue-data.js'), 'utf8')}; catalogue`);

test('storefront settings reference existing bedsheets and images', async () => {
	const settings = runInNewContext(`${await readFile(path.join(root, 'catalogue-settings.js'), 'utf8')}; catalogueSettings`);
	assert.ok(settings.featured.length > 0);
	for (const id of [...settings.featured, ...settings.newArrivals]) assert.ok(catalogue.some(product => product.id === id), `unknown product ${id}`);
	for (const [id, image] of Object.entries(settings.covers)) {
		assert.ok(catalogue.some(product => product.id === id));
		await readFile(path.join(root, image));
	}
	const series = new Set(catalogue.map(product => product.series));
	for (const name of series) assert.ok(settings.series[name], `missing series copy for ${name}`);
	for (const bed of settings.beds) assert.ok(series.has(bed.series), `bed ${bed.id} points to unknown series`);
	assert.match(new URL(settings.storeUrl).hostname, /^www\.amazon\.in$/);
	new Script(await readFile(path.join(root, 'storefront.js'), 'utf8'));
});

test('catalogue is bedsheet-only, complete and links to Amazon India', async () => {
	const result = spawnSync(process.execPath, [path.join(root, 'import-catalogue.mjs'), '--check'], { encoding: 'utf8' });
	assert.equal(result.status, 0, result.stderr);
	assert.ok(catalogue.length >= 8);
	const urls = new Set();
	for (const product of catalogue) {
		assert.equal(product.category, 'Bedsheets', `${product.id}: only bedsheets belong here`);
		for (const field of ['series', 'colour', 'hex', 'pattern', 'fabric', 'size', 'fits', 'pillowCovers']) assert.ok(product[field], `${product.id}: missing ${field}`);
		assert.ok(product.price > 0 && product.mrp >= product.price, `${product.id}: invalid price`);
		assert.ok(product.highlights.length > 0);
		assert.match(product.amazon, /^https:\/\/www\.amazon\.in\/dp\/[A-Z0-9]{10}$/);
		assert.ok(!urls.has(product.amazon), `${product.id}: repeated Amazon URL`);
		urls.add(product.amazon);
		for (const image of product.images) await readFile(path.join(root, image));
	}
	for (const asin of ['B0HSQPCZL2', 'B0HSSCG1MP', 'B0HSSKYRN2', 'B0HST1912F', 'B0HSSR8V4K', 'B0HV7T721X', 'B0HVJB8PTT', 'B0HVJ4H5FP']) {
		assert.ok(urls.has(`https://www.amazon.in/dp/${asin}`), `missing ${asin}`);
	}
});

test('page has no jewellery content or marketplace links other than Amazon', async () => {
	const html = await readFile(path.join(root, 'index.html'), 'utf8');
	assert.ok(!/jewel|earring|pendant|flipkart|meesho/i.test(html));
	const js = await readFile(path.join(root, 'storefront.js'), 'utf8');
	assert.ok(!/flipkart|meesho/i.test(js));
});

test('SEO files stay in sync with the catalogue and allow search and AI crawlers', async () => {
	const html = await readFile(path.join(root, 'index.html'), 'utf8');
	const graph = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])['@graph'];
	const list = graph.find(node => node['@type'] === 'ItemList');
	assert.equal(list.itemListElement.length, catalogue.length, 'run: node build-seo.mjs');
	for (const [index, product] of catalogue.entries()) {
		const item = list.itemListElement[index].item;
		assert.equal(item.name, product.name);
		assert.equal(item.offers.price, String(product.price));
		assert.equal(item.offers.url, product.amazon);
		assert.ok(html.includes(product.name), `${product.id}: missing from static HTML`);
	}
	assert.ok(graph.some(node => node['@type'] === 'FAQPage' && node.mainEntity.length > 0));
	assert.match(html, /<meta name="robots" content="index, follow/);
	assert.equal((html.match(/<h1[ >]/g) || []).length, 1);
	const robots = await readFile(path.join(root, 'robots.txt'), 'utf8');
	assert.ok(!/^\s*Disallow:\s*\S/mi.test(robots), 'robots.txt must not block pages');
	for (const bot of ['Googlebot', 'Bingbot', 'GPTBot', 'OAI-SearchBot', 'ChatGPT-User', 'ClaudeBot', 'PerplexityBot', 'Google-Extended']) assert.match(robots, new RegExp(`User-agent: ${bot}\\nAllow: /`));
	assert.match(robots, /Sitemap: https:\/\/kriomya\.com\/sitemap\.xml/);
	const sitemap = await readFile(path.join(root, 'sitemap.xml'), 'utf8');
	assert.match(sitemap, /<loc>https:\/\/kriomya\.com\/<\/loc>/);
	assert.match(sitemap, /<lastmod>\d{4}-\d{2}-\d{2}<\/lastmod>/);
	assert.match(await readFile(path.join(root, 'llms.txt'), 'utf8'), /^# KriOmya/);
});

test('importer preserves custom fields and old photos when a download fails', async context => {
	const directory = await mkdtemp(path.join(tmpdir(), 'kriomya-test-'));
	context.after(() => rm(directory, { recursive: true, force: true }));
	await copyFile(path.join(root, 'import-catalogue.mjs'), path.join(directory, 'import-catalogue.mjs'));
	await mkdir(path.join(directory, 'assets/products/test'), { recursive: true });
	await writeFile(path.join(directory, 'assets/products/test/original.png'), 'existing-photo');
	const fixture = [{ id: 'test', name: 'Test product', category: 'Test', description: 'Test description', price: 123, customField: 'keep me', images: ['assets/products/test/original.png', 'https://example.com/good.png', 'https://example.com/fail.png'] }];
	const filename = path.join(directory, 'catalogue-data.js');
	await writeFile(filename, `const catalogue = ${JSON.stringify(fixture)};`);
	const mock = `globalThis.fetch = async url => url.includes('fail') ? new Response('Missing', {status: 404}) : new Response(new Uint8Array([137,80,78,71]), {headers: {'content-type':'image/png'}});`;
	const result = spawnSync(process.execPath, ['--import', `data:text/javascript,${encodeURIComponent(mock)}`, path.join(directory, 'import-catalogue.mjs')], { encoding: 'utf8' });
	assert.equal(result.status, 1);
	assert.match(result.stderr, /404/);
	const updated = runInNewContext(`${await readFile(filename, 'utf8')}; catalogue`)[0];
	assert.equal(updated.price, 123);
	assert.equal(updated.customField, 'keep me');
	assert.ok(updated.images.includes('assets/products/test/original.png'));
	assert.ok(updated.images.includes('https://example.com/fail.png'));
	assert.ok(!updated.images.includes('https://example.com/good.png'));
	assert.equal(updated.imageSources[0].url, 'https://example.com/good.png');
	await readFile(path.join(directory, updated.imageSources[0].file));
	fixture[0].images = [];
	await writeFile(filename, `const catalogue = ${JSON.stringify(fixture)};`);
	const check = spawnSync(process.execPath, [path.join(directory, 'import-catalogue.mjs'), '--check'], { encoding: 'utf8' });
	assert.notEqual(check.status, 0);
	assert.match(check.stderr, /add an image URL/);
});