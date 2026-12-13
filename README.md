# KriOmya bedsheets

A static, bedsheet-only storefront for the KriOmya brand. Every product links to its Amazon India listing. No build step is needed: open [index.html](index.html), or serve the folder:

```sh
python3 -m http.server 8765
```

Then visit http://localhost:8765/.

## What is on the page

Hero showcase, collection filters with search and sorting, product quick view (gallery, zoom, share, deep links such as `/#product-kashida-camel-navy`), saved designs (kept in the visitor's browser), a bed-size finder, fabric guides, FAQ and a link to the Amazon store.

## Files

- [catalogue-data.js](catalogue-data.js): the products.
- [catalogue-settings.js](catalogue-settings.js): hero order (`featured`), "New" badges (`newArrivals`), cover images, series copy and bed sizes.
- [storefront.css](storefront.css) and [storefront.js](storefront.js): look and behaviour.
- [index.html](index.html): page structure and SEO.

## Add a bedsheet

Add an object to `const catalogue = [ ... ];` in [catalogue-data.js](catalogue-data.js):

```js
{
	"id": "my-new-bedsheet",
	"name": "Product name",
	"category": "Bedsheets",
	"series": "Kashida Collection",
	"colour": "Cream & Navy Blue",
	"hex": "#1d3a6e",
	"pattern": "Camel caravan",
	"tagline": "One short line.",
	"description": "A short, accurate description.",
	"fabric": "100% Cotton, 300 thread count",
	"size": "108 x 108 in (274 x 274 cm)",
	"fits": "King & Super King",
	"pillowCovers": "2 x 18 x 27 in",
	"price": 1249,
	"mrp": 1999,
	"highlights": ["Point one", "Point two"],
	"amazon": "https://www.amazon.in/dp/ASIN",
	"images": ["assets/products/my-new-bedsheet/1.jpg"]
}
```

- `id` is unique, lowercase and hyphen-separated. `series` must match an entry in `catalogueSettings.series`; a new series needs copy there and a collection filter appears automatically.
- `price` and `mrp` are maintained by hand from the Amazon listing; the site does not read live prices. Update them when Amazon changes.
- Add the id to `newArrivals` for a "New" badge, or `featured` to put it in the hero.
- Use only images you own or may display. Keep photos under `assets/products/<id>/`.

## SEO and AI search

After changing products, prices or FAQ text, run `node build-seo.mjs`. It rewrites the structured data (Organization, WebSite, product list with offers, FAQ), a plain-HTML product list for crawlers that do not run JavaScript, [sitemap.xml](sitemap.xml) and [llms.txt](llms.txt). [robots.txt](robots.txt) allows Google, Bing and the main AI search and assistant crawlers. The tests fail if these drift from the catalogue.

After publishing, add `https://kriomya.com/sitemap.xml` in Google Search Console (the verification file is already included) and Bing Webmaster Tools.

## Check

```sh
node import-catalogue.mjs --check
node --test catalogue.test.mjs
```

## Notes

- Purchases, delivery and returns are handled by Amazon India.
- Jewellery was removed from the site. The previous version is backed up outside this folder in `../kriomya-backup-before-redesign`.
- The two Camel Caravan Kashida listings list 108 x 108 in in their title and bullets, but their Amazon size-chart photo says 90 x 108 in. That photo is left out of the gallery; confirm the correct size with Amazon and update the listing if needed.
- Publishing: commit and push these files to the branch configured for GitHub Pages in `kriomya/kriomya.github.io`.
