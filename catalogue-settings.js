const catalogueSettings = {
	storeUrl: 'https://www.amazon.in/s?i=merchant-items&me=A1JZYAKUMNOF0E&s=popularity-rank&fs=true',
	// Product IDs shown, in order, in the hero showcase.
	featured: ['kashida-camel-navy', 'feather-bedsheet-navy', 'kashida-cream-mustard-bouquet', 'geometric-leaf-bedsheet-maroon', 'kashida-camel-mustard', 'floral-patchwork-bedsheet'],
	// Product IDs that carry the "New" badge.
	newArrivals: ['kashida-cream-mustard-bouquet', 'kashida-camel-mustard', 'kashida-camel-navy'],
	// Optional cover image per product ID; the product gallery remains intact.
	covers: {
		'feather-bedsheet-navy': 'assets/products/feather-bedsheet-navy/957358f4074db39a.jpg',
		'geometric-triangle-bedsheet': 'assets/products/geometric-triangle-bedsheet/a0bcc898404433fd.jpg',
		'geometric-leaf-bedsheet-brown': 'assets/products/geometric-leaf-bedsheet-brown/99d5096be7ffa8dd.jpg',
		'floral-patchwork-bedsheet': 'assets/products/floral-patchwork-bedsheet/1f718c319366ca0b.jpg',
		'geometric-leaf-bedsheet-maroon': 'assets/products/geometric-leaf-bedsheet-maroon/9348fe2c45dd5662.jpg'
	},
	series: {
		'Kashida Collection': {
			headline: 'Heritage prints, super king scale.',
			text: 'Traditional camel, bouquet and rangoli-inspired prints on 100% cotton with a 300 thread count. A generous 108 x 108 inch sheet drapes beautifully over king and super king beds.',
			specs: [['Fabric', '100% cotton'], ['Thread count', '300'], ['Sheet size', '108 x 108 in'], ['Pillow covers', '2 x 18 x 27 in'], ['Best for', 'King & Super King']]
		},
		'Glace Cotton': {
			headline: 'Smooth, everyday comfort.',
			text: 'A smooth-finish Glace Cotton in bold, modern prints. The 90 x 108 inch flat sheet is made for double and queen beds, and is easy to wash and keep fresh.',
			specs: [['Fabric', 'Glace Cotton, 125 GSM'], ['Sheet size', '90 x 108 in'], ['Pillow covers', '2 x 18 x 27 in'], ['Care', 'Machine washable'], ['Best for', 'Double & Queen']]
		}
	},
	// Mattress sizes in inches [width, length], and the sheet series that suits each.
	beds: [
		{ id: 'double', label: 'Double', size: [54, 75], series: 'Glace Cotton' },
		{ id: 'queen', label: 'Queen', size: [60, 78], series: 'Glace Cotton' },
		{ id: 'king', label: 'King', size: [72, 78], series: 'Kashida Collection' },
		{ id: 'super-king', label: 'Super King', size: [78, 80], series: 'Kashida Collection' }
	]
};
