(() => {
	'use strict';
	const settings = catalogueSettings;
	const $ = (selector, root = document) => root.querySelector(selector);
	const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
	const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
	const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;
	const SVG_NS = 'http://www.w3.org/2000/svg';

	function h(tag, props = {}, ...children) {
		const element = document.createElement(tag);
		for (const [key, value] of Object.entries(props)) {
			if (key.startsWith('aria-') && typeof value === 'boolean') { element.setAttribute(key, String(value)); continue; }
			if (value === null || value === undefined || value === false) continue;
			if (key === 'class') element.className = value;
			else if (key === 'text') element.textContent = value;
			else if (key.startsWith('on')) element.addEventListener(key.slice(2), value);
			else element.setAttribute(key, value === true ? '' : value);
		}
		element.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
		return element;
	}

	const money = value => '₹' + Number(value).toLocaleString('en-IN');
	const discount = product => product.mrp > product.price ? Math.round((1 - product.price / product.mrp) * 100) : 0;
	const sheetArea = product => (product.size.match(/\d+/g) || [0, 0]).slice(0, 2).reduce((a, b) => a * b, 1);

	// Only HTTPS links to Amazon India are ever rendered as buy links.
	function amazonUrl(url) {
		try {
			const parsed = new URL(url);
			const host = parsed.hostname.replace(/^www\./, '');
			return parsed.protocol === 'https:' && !parsed.username && !parsed.password && host === 'amazon.in' ? parsed.href : null;
		} catch { return null; }
	}
	const storeUrl = amazonUrl(settings.storeUrl);

	const products = catalogue.map(product => {
		const cover = settings.covers[product.id] || product.images[0];
		return { ...product, cover, gallery: [cover, ...product.images.filter(image => image !== cover)], buy: amazonUrl(product.amazon), isNew: settings.newArrivals.includes(product.id) };
	});
	const byId = new Map(products.map(product => [product.id, product]));
	const seriesNames = [...new Set(products.map(product => product.series))];

	const toast = (() => {
		const element = $('#toast');
		let timer;
		return message => {
			element.textContent = message;
			element.classList.add('show');
			clearTimeout(timer);
			timer = setTimeout(() => element.classList.remove('show'), 2400);
		};
	})();

	/* Saved designs */
	const savedKey = 'kriomya-saved';
	const saved = new Set((() => { try { return JSON.parse(localStorage.getItem(savedKey)) || []; } catch { return []; } })().filter(id => byId.has(id)));
	const persistSaved = () => { try { localStorage.setItem(savedKey, JSON.stringify([...saved])); } catch { /* storage unavailable */ } };
	const savedButton = $('#open-saved');
	const savedCount = $('#saved-count');

	function toggleSaved(id) {
		const adding = !saved.has(id);
		if (adding) saved.add(id); else saved.delete(id);
		persistSaved();
		refreshSaved();
		toast(adding ? 'Saved to your list' : 'Removed from your list');
		if (adding) {
			savedButton.classList.remove('bump');
			void savedButton.offsetWidth;
			savedButton.classList.add('bump');
		}
	}

	function refreshSaved() {
		savedCount.textContent = saved.size;
		savedCount.hidden = saved.size === 0;
		$$('[data-heart]').forEach(button => {
			const on = saved.has(button.dataset.heart);
			button.setAttribute('aria-pressed', on);
			if (button.id === 'dialog-save') $('span', button).textContent = on ? 'Saved' : 'Save';
		});
		renderSavedList();
	}

	function heartIcon() {
		const svg = document.createElementNS(SVG_NS, 'svg');
		svg.setAttribute('viewBox', '0 0 24 24');
		svg.setAttribute('class', 'icon');
		svg.setAttribute('aria-hidden', 'true');
		const path = document.createElementNS(SVG_NS, 'path');
		path.setAttribute('d', 'M12 20.5s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.6a4.3 4.3 0 0 1 7.5 2.7c0 5.6-7.5 10.2-7.5 10.2z');
		svg.append(path);
		return svg;
	}

	/* Store links */
	$$('[data-store]').forEach(link => { if (storeUrl) link.href = storeUrl; else link.hidden = true; });

	/* Hero showcase */
	const heroProducts = settings.featured.map(id => byId.get(id)).filter(Boolean);
	const arch = $('#hero-arch');
	const swatchWrap = $('#hero-swatches');
	let heroIndex = 0;
	let heroTimer;
	let heroPaused = false;

	heroProducts.forEach((product, index) => {
		arch.append(h('img', { src: product.cover, alt: index === 0 ? product.name : '', loading: index === 0 ? 'eager' : 'lazy', fetchpriority: index === 0 ? 'high' : null, decoding: 'async' }));
		swatchWrap.append(h('button', { class: 'swatch', type: 'button', style: `background:${product.hex}`, 'aria-label': product.name, title: product.colour, 'aria-pressed': index === 0, onclick: () => { setHero(index); restartHero(); } }));
	});

	function setHero(index) {
		heroIndex = (index + heroProducts.length) % heroProducts.length;
		const product = heroProducts[heroIndex];
		$$('img', arch).forEach((image, i) => { image.classList.toggle('on', i === heroIndex); image.alt = i === heroIndex ? product.name : ''; });
		$$('.swatch', swatchWrap).forEach((swatch, i) => swatch.setAttribute('aria-pressed', i === heroIndex));
		$('#hero-series').textContent = product.series;
		$('#hero-name').textContent = product.name;
		$('#hero-price').textContent = money(product.price);
		$('#hero-mrp').textContent = money(product.mrp);
		const buy = $('#hero-buy');
		if (product.buy) { buy.href = product.buy; buy.hidden = false; } else buy.hidden = true;
		const card = $('#hero-card');
		card.style.animation = 'none';
		void card.offsetWidth;
		card.style.animation = '';
	}
	function restartHero() {
		clearInterval(heroTimer);
		if (reduceMotion) return;
		heroTimer = setInterval(() => { if (!heroPaused && !document.hidden) setHero(heroIndex + 1); }, 6000);
	}
	if (heroProducts.length) {
		setHero(0);
		restartHero();
		$('#hero-prev').addEventListener('click', () => { setHero(heroIndex - 1); restartHero(); });
		$('#hero-next').addEventListener('click', () => { setHero(heroIndex + 1); restartHero(); });
		$('#hero-view').addEventListener('click', () => openProduct(heroProducts[heroIndex].id));
		const stage = $('#hero-stage');
		stage.addEventListener('pointerenter', () => { heroPaused = true; });
		stage.addEventListener('pointerleave', () => { heroPaused = false; arch.style.transform = ''; });
		stage.addEventListener('focusin', () => { heroPaused = true; });
		stage.addEventListener('focusout', () => { heroPaused = false; });
		if (finePointer && !reduceMotion) {
			arch.addEventListener('pointermove', event => {
				const box = arch.getBoundingClientRect();
				const x = (event.clientX - box.left) / box.width - .5;
				const y = (event.clientY - box.top) / box.height - .5;
				arch.style.transform = `rotateY(${x * 7}deg) rotateX(${-y * 7}deg)`;
			});
		}
	}

	/* Shop */
	const state = { filter: 'All', query: '', sort: 'featured' };
	const grid = $('#grid');
	const filters = $('#filters');

	function renderFilters() {
		filters.replaceChildren(...['All', ...seriesNames].map(name => h('button', {
			class: 'chip', type: 'button', 'aria-pressed': state.filter === name,
			text: name === 'All' ? `All designs (${products.length})` : `${name} (${products.filter(p => p.series === name).length})`,
			onclick: () => setFilter(name)
		})));
	}

	function setFilter(name) {
		state.filter = name === 'All' || seriesNames.includes(name) ? name : 'All';
		renderFilters();
		renderGrid();
	}

	function visibleProducts() {
		const query = state.query.trim().toLowerCase();
		let list = products.filter(product => (state.filter === 'All' || product.series === state.filter)
			&& (!query || [product.name, product.colour, product.pattern, product.series, product.fits, product.fabric].join(' ').toLowerCase().includes(query)));
		if (state.sort === 'low') list = [...list].sort((a, b) => a.price - b.price);
		if (state.sort === 'high') list = [...list].sort((a, b) => b.price - a.price);
		if (state.sort === 'size') list = [...list].sort((a, b) => sheetArea(b) - sheetArea(a));
		return list;
	}

	function card(product, index) {
		const off = discount(product);
		const heart = h('button', { class: 'heart', type: 'button', 'data-heart': product.id, 'aria-pressed': saved.has(product.id), 'aria-label': `Save ${product.name}`, onclick: event => {
			event.stopPropagation();
			toggleSaved(product.id);
			heart.classList.remove('pop');
			void heart.offsetWidth;
			heart.classList.add('pop');
		} }, heartIcon());
		const media = h('button', { class: 'card-media', type: 'button', tabindex: '-1', 'aria-hidden': 'true', onclick: () => openProduct(product.id) },
			h('img', { src: product.gallery[0], alt: '', loading: 'lazy', decoding: 'async' }),
			product.gallery[1] ? h('img', { class: 'alt', src: product.gallery[1], alt: '', loading: 'lazy', decoding: 'async' }) : null,
			h('span', { class: 'quick', text: 'Quick view' }));
		return h('article', { class: 'card', style: `--i:${index}` },
			h('div', { class: 'badges' }, product.isNew ? h('span', { class: 'badge', text: 'New' }) : null, off ? h('span', { class: 'badge light', text: `${off}% off` }) : null),
			heart, media,
			h('div', { class: 'card-body' },
				h('p', { class: 'card-series', text: product.series }),
				h('h3', {}, h('button', { type: 'button', text: product.name, onclick: () => openProduct(product.id) })),
				h('p', { class: 'card-meta' }, h('span', { class: 'dot', style: `background:${product.hex}` }), `${product.colour} · fits ${product.fits}`),
				h('div', { class: 'card-foot' },
					h('p', { class: 'price' }, money(product.price), h('s', { text: money(product.mrp) })),
					product.buy ? h('a', { class: 'buy-link', href: product.buy, target: '_blank', rel: 'noopener noreferrer', 'aria-label': `Buy ${product.name} on Amazon`, text: 'Buy on Amazon ↗' }) : null)));
	}

	function renderGrid() {
		const list = visibleProducts();
		grid.replaceChildren(...list.map(card));
		$('#empty').hidden = list.length > 0;
		$('#result-count').textContent = list.length === 1 ? 'Showing 1 bedsheet' : `Showing ${list.length} bedsheets`;
		refreshSaved();
	}

	$('#search').addEventListener('input', event => { state.query = event.target.value; renderGrid(); });
	$('#sort').addEventListener('change', event => { state.sort = event.target.value; renderGrid(); });
	$('#reset').addEventListener('click', () => { state.query = ''; state.sort = 'featured'; $('#search').value = ''; $('#sort').value = 'featured'; setFilter('All'); });
	$$('[data-filter]').forEach(link => link.addEventListener('click', () => setFilter(link.dataset.filter)));

	/* Product dialog */
	const dialog = $('#product-dialog');
	const galleryMain = $('#gallery-main');
	const galleryImage = $('#gallery-image');
	let current = null;
	let photo = 0;

	function showPhoto(index) {
		photo = (index + current.gallery.length) % current.gallery.length;
		galleryImage.src = current.gallery[photo];
		galleryImage.alt = `${current.name}, photo ${photo + 1} of ${current.gallery.length}`;
		$$('.thumb', $('#gallery-thumbs')).forEach((thumb, i) => thumb.setAttribute('aria-current', i === photo));
		const active = $$('.thumb', $('#gallery-thumbs'))[photo];
		if (active) active.scrollIntoView({ block: 'nearest', inline: 'nearest' });
	}

	function openProduct(id) {
		const product = byId.get(id);
		if (!product) return;
		current = product;
		$('#dialog-series').textContent = product.series;
		$('#dialog-title').textContent = product.name;
		$('#dialog-price').textContent = money(product.price);
		$('#dialog-mrp').textContent = money(product.mrp);
		$('#dialog-off').textContent = discount(product) ? `${discount(product)}% off` : '';
		$('#dialog-description').textContent = product.description;
		$('#dialog-highlights').replaceChildren(...product.highlights.map(text => h('li', { text })));
		$('#dialog-specs').replaceChildren(...[['Colour', product.colour], ['Print', product.pattern], ['Fabric', product.fabric], ['Sheet size', product.size], ['Pillow covers', product.pillowCovers], ['Best for', product.fits + ' beds']]
			.map(([label, value]) => h('div', {}, h('dt', { text: label }), h('dd', { text: value }))));
		const buy = $('#dialog-buy');
		if (product.buy) { buy.href = product.buy; buy.hidden = false; } else buy.hidden = true;
		$('#dialog-save').dataset.heart = product.id;
		$('#gallery-thumbs').replaceChildren(...product.gallery.map((src, index) => h('button', { class: 'thumb', type: 'button', 'aria-label': `Show photo ${index + 1}`, onclick: () => showPhoto(index) }, h('img', { src, alt: '', loading: 'lazy' }))));
		galleryMain.classList.remove('zoom');
		showPhoto(0);
		refreshSaved();
		if (!dialog.open) dialog.showModal();
		dialog.scrollTop = 0;
		history.replaceState(null, '', `#product-${product.id}`);
	}

	function closeDialogs() {
		if (dialog.open) dialog.close();
	}
	dialog.addEventListener('close', () => { if (location.hash.startsWith('#product-')) history.replaceState(null, '', location.pathname + location.search + '#shop'); });
	dialog.addEventListener('click', event => { if (event.target === dialog) dialog.close(); });
	$('#close-dialog').addEventListener('click', closeDialogs);
	$('#gallery-prev').addEventListener('click', () => showPhoto(photo - 1));
	$('#gallery-next').addEventListener('click', () => showPhoto(photo + 1));
	dialog.addEventListener('keydown', event => {
		if (event.key === 'ArrowLeft') showPhoto(photo - 1);
		if (event.key === 'ArrowRight') showPhoto(photo + 1);
	});
	galleryMain.addEventListener('pointermove', event => {
		if (event.pointerType !== 'mouse') return;
		const box = galleryMain.getBoundingClientRect();
		galleryMain.style.setProperty('--zx', ((event.clientX - box.left) / box.width * 100) + '%');
		galleryMain.style.setProperty('--zy', ((event.clientY - box.top) / box.height * 100) + '%');
		galleryMain.classList.add('zoom');
	});
	galleryMain.addEventListener('pointerleave', () => galleryMain.classList.remove('zoom'));
	let touchX = null;
	galleryMain.addEventListener('touchstart', event => { touchX = event.touches[0].clientX; }, { passive: true });
	galleryMain.addEventListener('touchend', event => {
		if (touchX === null) return;
		const delta = event.changedTouches[0].clientX - touchX;
		if (Math.abs(delta) > 40) showPhoto(photo + (delta < 0 ? 1 : -1));
		touchX = null;
	});
	$('#dialog-save').addEventListener('click', () => toggleSaved(current.id));
	$('#dialog-share').addEventListener('click', async () => {
		const url = `${location.origin}${location.pathname}#product-${current.id}`;
		try {
			if (navigator.share) await navigator.share({ title: current.name, text: `${current.name} by KriOmya`, url });
			else { await navigator.clipboard.writeText(url); toast('Link copied'); }
		} catch (error) { if (error.name !== 'AbortError') toast('Could not share this link'); }
	});

	/* Saved list */
	const savedDialog = $('#saved-dialog');
	function renderSavedList() {
		const list = $('#saved-list');
		const items = [...saved].map(id => byId.get(id));
		if (!items.length) {
			list.replaceChildren(h('div', { class: 'saved-empty' }, h('strong', { text: 'Nothing saved yet' }), 'Tap the heart on any design to keep it here.'));
			return;
		}
		list.replaceChildren(...items.map(product => h('div', { class: 'saved-item' },
			h('img', { src: product.gallery[0], alt: '', loading: 'lazy' }),
			h('div', {}, h('h3', { text: product.name }), h('p', { text: `${money(product.price)} · ${product.series}` }),
				h('div', { class: 'links' },
					h('button', { type: 'button', text: 'View', onclick: () => { savedDialog.close(); openProduct(product.id); } }),
					product.buy ? h('a', { href: product.buy, target: '_blank', rel: 'noopener noreferrer', text: 'Amazon ↗' }) : null)),
			h('button', { class: 'remove', type: 'button', 'aria-label': `Remove ${product.name}`, text: '×', onclick: () => toggleSaved(product.id) }))));
	}
	savedButton.addEventListener('click', () => savedDialog.showModal());
	$('#close-saved').addEventListener('click', () => savedDialog.close());
	savedDialog.addEventListener('click', event => { if (event.target === savedDialog) savedDialog.close(); });

	/* Size finder */
	const bedOptions = $('#bed-options');
	const svg = $('#bed-svg');
	const sheetSizes = Object.fromEntries(seriesNames.map(name => [name, (products.find(p => p.series === name).size.match(/\d+/g) || []).slice(0, 2).map(Number)]));
	const scale = 3.1;
	const drawn = {};
	const make = (tag, attrs) => { const el = document.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); svg.append(el); return el; };
	const altSheet = make('rect', { rx: 10, fill: 'none', stroke: '#b9a98c', 'stroke-width': 1.5, 'stroke-dasharray': '6 6' });
	const sheet = make('rect', { rx: 10, fill: 'rgba(176,125,31,.2)', stroke: '#b07d1f', 'stroke-width': 2 });
	const mattress = make('rect', { rx: 8, fill: '#fffdf9', stroke: '#1d1815', 'stroke-width': 2 });
	const pillowA = make('rect', { rx: 6, fill: '#f3eadb', stroke: '#1d1815', 'stroke-width': 1.4 });
	const pillowB = make('rect', { rx: 6, fill: '#f3eadb', stroke: '#1d1815', 'stroke-width': 1.4 });
	const label = make('text', { 'text-anchor': 'middle', fill: '#6b6056', 'font-size': 13, 'font-family': 'Inter, sans-serif' });
	const sheetLabel = make('text', { 'text-anchor': 'middle', fill: '#8a5f0f', 'font-size': 12, 'font-weight': 600, 'font-family': 'Inter, sans-serif' });
	const altLabel = make('text', { 'text-anchor': 'middle', fill: '#8a7e6c', 'font-size': 11, 'font-family': 'Inter, sans-serif' });

	function place(el, w, l, cx, cy) {
		el.setAttribute('x', cx - w * scale / 2); el.setAttribute('y', cy - l * scale / 2);
		el.setAttribute('width', w * scale); el.setAttribute('height', l * scale);
	}
	function drawBed(values) {
		const cx = 210, cy = 182;
		place(sheet, values.sw, values.sl, cx, cy);
		place(altSheet, values.aw, values.al, cx, cy);
		place(mattress, values.mw, values.ml, cx, cy);
		const top = cy - values.ml * scale / 2;
		const pillowW = Math.min(values.mw * .38, 28) * scale, pillowH = 14 * scale * .6;
		for (const [pillow, dx] of [[pillowA, -1], [pillowB, 1]]) {
			pillow.setAttribute('width', pillowW); pillow.setAttribute('height', pillowH);
			pillow.setAttribute('x', cx + dx * (values.mw * scale * .24) - pillowW / 2); pillow.setAttribute('y', top + 8);
		}
		label.setAttribute('x', cx); label.setAttribute('y', cy + 6);
		sheetLabel.setAttribute('x', cx); sheetLabel.setAttribute('y', cy - values.sl * scale / 2 - 8);
		altLabel.setAttribute('x', cx); altLabel.setAttribute('y', cy + values.al * scale / 2 + 16);
	}
	function tween(target) {
		const from = { ...drawn };
		const keys = Object.keys(target);
		if (reduceMotion || !keys.every(k => k in from)) { Object.assign(drawn, target); drawBed(drawn); return; }
		const start = performance.now();
		const step = now => {
			const t = Math.min(1, (now - start) / 600);
			const e = 1 - Math.pow(1 - t, 3);
			for (const k of keys) drawn[k] = from[k] + (target[k] - from[k]) * e;
			drawBed(drawn);
			if (t < 1) requestAnimationFrame(step);
		};
		requestAnimationFrame(step);
	}

	let selectedBed = 'queen';
	function selectBed(id) {
		const bed = settings.beds.find(item => item.id === id) || settings.beds[1];
		selectedBed = bed.id;
		$$('.bed-option', bedOptions).forEach(button => button.setAttribute('aria-checked', button.dataset.bed === bed.id));
		const best = sheetSizes[bed.series];
		const other = seriesNames.find(name => name !== bed.series);
		const alt = sheetSizes[other] || best;
		const drop = Math.round((best[0] - bed.size[0]) / 2);
		label.textContent = `${bed.label} mattress ${bed.size[0]} x ${bed.size[1]} in`;
		sheetLabel.textContent = `${bed.series} ${best[0]} x ${best[1]} in`;
		altLabel.textContent = other ? `${other} ${alt[0]} x ${alt[1]} in (dashed)` : '';
		tween({ mw: bed.size[0], ml: bed.size[1], sw: best[0], sl: best[1], aw: alt[0], al: alt[1] });
		$('#size-result').replaceChildren(h('strong', { text: `${bed.series}, ${best[0]} x ${best[1]} in` }), h('p', { text: `Best match for a ${bed.label.toLowerCase()} bed: about ${drop} in of overhang on each side. Mattress sizes vary, so measure yours before you buy.` }));
		$('#bed-caption').textContent = `${bed.label} bed (${bed.size[0]} x ${bed.size[1]} in) with a flat sheet`;
		$('#size-shop').textContent = `Shop ${bed.series}`;
		$('#size-shop').dataset.series = bed.series;
	}
	settings.beds.forEach((bed, index) => bedOptions.append(h('button', { class: 'bed-option', type: 'button', role: 'radio', 'data-bed': bed.id, 'aria-checked': false, tabindex: index === 1 ? '0' : '-1', text: bed.label, onclick: () => selectBed(bed.id), onkeydown: event => {
		const options = $$('.bed-option', bedOptions);
		const i = options.indexOf(event.currentTarget);
		const move = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
		if (!move) return;
		event.preventDefault();
		const next = options[(i + move + options.length) % options.length];
		next.focus(); next.click();
	} })));
	$('#size-shop').addEventListener('click', event => setFilter(event.currentTarget.dataset.series));
	$$('.bed-option', bedOptions).forEach(option => option.addEventListener('click', () => $$('.bed-option', bedOptions).forEach(o => o.tabIndex = o === option ? 0 : -1)));
	selectBed(selectedBed);

	/* Fabric tabs */
	const tabs = $('#fabric-tabs');
	const panel = $('#fabric-panel');
	function showFabric(name) {
		const info = settings.series[name];
		const items = products.filter(product => product.series === name);
		$$('.tab', tabs).forEach(tab => { const on = tab.dataset.series === name; tab.setAttribute('aria-selected', on); tab.tabIndex = on ? 0 : -1; });
		panel.setAttribute('aria-labelledby', `tab-${seriesNames.indexOf(name)}`);
		panel.replaceChildren(
			h('div', { class: 'fabric-photos' }, items.slice(0, 2).map(product => h('img', { src: product.cover, alt: product.name, loading: 'lazy' }))),
			h('div', { class: 'fabric-copy' },
				h('h3', { text: info.headline }), h('p', { text: info.text }),
				h('dl', { class: 'spec-list' }, info.specs.map(([term, value]) => h('div', {}, h('dt', { text: term }), h('dd', { text: value })))),
				h('a', { class: 'button button-dark', href: '#shop', text: `Shop ${name}`, onclick: () => setFilter(name) })));
	}
	seriesNames.forEach((name, index) => tabs.append(h('button', { class: 'tab', id: `tab-${index}`, type: 'button', role: 'tab', 'data-series': name, text: name, onclick: () => showFabric(name), onkeydown: event => {
		const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
		if (!move) return;
		const next = seriesNames[(index + move + seriesNames.length) % seriesNames.length];
		showFabric(next);
		$(`[data-series="${next}"]`, tabs).focus();
	} })));
	showFabric(seriesNames.includes('Kashida Collection') ? 'Kashida Collection' : seriesNames[0]);

	/* Page chrome: header, progress, menu, reveal, active nav */
	const header = $('#site-header');
	const progress = $('#scroll-progress');
	const nav = $('#nav');
	const menuButton = $('#menu-button');
	function onScroll() {
		header.classList.toggle('scrolled', scrollY > 10);
		const max = document.documentElement.scrollHeight - innerHeight;
		progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
	}
	addEventListener('scroll', onScroll, { passive: true });
	onScroll();

	function setMenu(open) {
		nav.classList.toggle('open', open);
		menuButton.setAttribute('aria-expanded', open);
		menuButton.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
	}
	menuButton.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
	$$('a', nav).forEach(link => link.addEventListener('click', () => setMenu(false)));
	addEventListener('keydown', event => { if (event.key === 'Escape') setMenu(false); });

	const revealItems = $$('.reveal');
	$$('.why-grid .reveal, .hero-copy .reveal').forEach((element, index) => element.style.setProperty('--d', `${(index % 5) * 90}ms`));
	if ('IntersectionObserver' in window && !reduceMotion) {
		const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.classList.add('in'); observer.unobserve(entry.target); } }), { threshold: .12, rootMargin: '0px 0px -40px' });
		revealItems.forEach(element => observer.observe(element));
		const sections = $$('main section[id]');
		const spy = new IntersectionObserver(entries => entries.forEach(entry => {
			if (!entry.isIntersecting) return;
			$$('a', nav).forEach(link => link.classList.toggle('active', link.getAttribute('href') === `#${entry.target.id}`));
		}), { rootMargin: '-45% 0px -50% 0px' });
		sections.forEach(section => spy.observe(section));
	} else revealItems.forEach(element => element.classList.add('in'));

	if (!reduceMotion) {
		$$('[data-count]').forEach(element => {
			const target = Number(element.dataset.count);
			const start = performance.now();
			const step = now => {
				const t = Math.min(1, (now - start) / 1200);
				element.textContent = Math.round(target * (1 - Math.pow(1 - t, 3)));
				if (t < 1) requestAnimationFrame(step);
			};
			element.textContent = '0';
			requestAnimationFrame(step);
		});
	}

	/* Initial render and deep links */
	renderFilters();
	renderGrid();
	function openFromHash() {
		const match = location.hash.match(/^#product-([a-z0-9-]+)$/);
		if (match && byId.has(match[1])) openProduct(match[1]);
	}
	openFromHash();
	addEventListener('hashchange', openFromHash);
})();
