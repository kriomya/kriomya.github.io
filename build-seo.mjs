// Regenerates crawler-facing content from catalogue-data.js: JSON-LD, a static product list
// (replaced by the interactive grid when JavaScript runs), sitemap.xml and llms.txt.
// Run after editing the catalogue: node build-seo.mjs
import { readFile, writeFile } from 'node:fs/promises';
import { runInNewContext } from 'node:vm';

const SITE = 'https://kriomya.com/';
const today = new Date().toISOString().slice(0, 10);
const catalogue = runInNewContext(`${await readFile('catalogue-data.js', 'utf8')}; catalogue`);
const settings = runInNewContext(`${await readFile('catalogue-settings.js', 'utf8')}; catalogueSettings`);
let html = await readFile('index.html', 'utf8');

const abs = path => SITE + path.split('/').map(encodeURIComponent).join('/');
const cover = product => settings.covers[product.id] || product.images[0];
const images = product => [cover(product), ...product.images.filter(image => image !== cover(product))].slice(0, 4).map(abs);
const esc = text => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const asin = product => product.amazon.split('/dp/')[1];

const faq = [...html.matchAll(/<details[^>]*><summary>(.*?)<\/summary><p>(.*?)<\/p><\/details>/g)]
	.map(([, question, answer]) => ({ '@type': 'Question', name: question.replace(/<[^>]+>/g, ''), acceptedAnswer: { '@type': 'Answer', text: answer.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&') } }));

const graph = [
	{ '@type': 'Organization', '@id': `${SITE}#organization`, name: 'KriOmya', url: SITE, logo: `${SITE}logo.png`, description: 'KriOmya makes printed cotton bedsheet sets with pillow covers, sold on Amazon India.', sameAs: [settings.storeUrl] },
	{ '@type': 'WebSite', '@id': `${SITE}#website`, url: SITE, name: 'KriOmya', inLanguage: 'en-IN', publisher: { '@id': `${SITE}#organization` } },
	{ '@type': 'WebPage', '@id': `${SITE}#webpage`, url: SITE, name: 'KriOmya | Printed Cotton Bedsheets for Beautiful Bedrooms', isPartOf: { '@id': `${SITE}#website` }, about: { '@id': `${SITE}#organization` }, dateModified: today },
	{ '@type': 'ItemList', '@id': `${SITE}#catalogue`, name: 'KriOmya bedsheet collection', numberOfItems: catalogue.length, itemListElement: catalogue.map((product, index) => ({ '@type': 'ListItem', position: index + 1, item: {
		'@type': 'Product', name: product.name, description: product.description, image: images(product), sku: asin(product), brand: { '@type': 'Brand', name: 'KriOmya' },
		category: 'Bedsheets', color: product.colour, material: product.fabric, pattern: product.pattern,
		offers: { '@type': 'Offer', url: product.amazon, priceCurrency: 'INR', price: String(product.price), itemCondition: 'https://schema.org/NewCondition' } } })) },
	{ '@type': 'FAQPage', mainEntity: faq }
];
const jsonLd = `<script type="application/ld+json">\n${JSON.stringify({ '@context': 'https://schema.org', '@graph': graph }, null, 2)}\n</script>`;

const staticList = catalogue.map(product => `<article class="card" style="opacity:1;transform:none">
<h3><a href="${esc(product.amazon)}" rel="noopener noreferrer">${esc(product.name)}</a></h3>
<p>${esc(product.series)} · ${esc(product.colour)} · ${esc(product.size)} · fits ${esc(product.fits)}</p>
<p>${esc(product.description)}</p>
<p>₹${product.price.toLocaleString('en-IN')} (MRP ₹${product.mrp.toLocaleString('en-IN')}) on Amazon India</p>
</article>`).join('\n');

const replaceBetween = (text, start, end, content) => {
	const a = text.indexOf(start), b = text.indexOf(end);
	if (a < 0 || b < a) throw new Error(`Missing markers ${start}`);
	return text.slice(0, a + start.length) + '\n' + content + '\n' + text.slice(b);
};
html = replaceBetween(html, '<!-- seo:start -->', '<!-- seo:end -->', jsonLd);
html = replaceBetween(html, '<!-- static:start -->', '<!-- static:end -->', staticList);
await writeFile('index.html', html);

const urls = catalogue.flatMap(product => images(product).slice(0, 1)).map(url => `    <image:image><image:loc>${esc(url)}</image:loc></image:image>`).join('\n');
await writeFile('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
  <url>
    <loc>${SITE}</loc>
    <lastmod>${today}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>1.0</priority>
${urls}
  </url>
</urlset>
`);

const llms = `# KriOmya

> KriOmya is a bedsheet brand. We make printed cotton bedsheet sets, each with a flat bedsheet and two pillow covers, sold on Amazon India.

Website: ${SITE}
Amazon store: ${settings.storeUrl}

## Collections
- Kashida Collection: 100% cotton, 300 thread count, 108 x 108 in super king flat sheet with two 18 x 27 in pillow covers. Fits king and super king beds.
- Glace Cotton: 125 GSM Glace Cotton, 90 x 108 in flat sheet with two 18 x 27 in pillow covers. Fits double and queen beds.

## Products
${catalogue.map(product => `- [${product.name}](${product.amazon}): ${product.colour}, ${product.pattern}. ₹${product.price} (MRP ₹${product.mrp}) on Amazon India.`).join('\n')}

## Notes
- Purchases, delivery and returns are handled by Amazon India. Prices shown are those on Amazon when the site was last updated and may change.
`;
await writeFile('llms.txt', llms);
console.log(`SEO files updated for ${catalogue.length} products (${today}).`);
