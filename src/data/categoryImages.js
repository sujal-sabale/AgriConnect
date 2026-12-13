const CATEGORY_IMAGE_MAP = {
  fertilizers: 'Assets/Marketplace/organik npk.jpg',
  seeds: 'Assets/Marketplace/vegetable-seeds.jpg',
  pesticides: 'Assets/Marketplace/Astha-Neem-pesticide.webp',
  irrigation: 'Assets/Marketplace/sprinkler-irrigation.jpg',
  tools: 'Assets/Marketplace/Garden Tool Kit.jpg',
  organic: 'Assets/Marketplace/vermicompost.png',
  machinery: 'Assets/Rentals/sprayer.jpg',
  tractors: 'Assets/Rentals/tractor-mahindra.jpg',
  harvesters: 'Assets/Rentals/harvester.jpg',
  rotavators: 'Assets/Rentals/rotavator.jpg',
  'seed drills': 'Assets/Rentals/seed-drill.jpg',
  sprayers: 'Assets/Rentals/sprayer.jpg',
  cultivators: 'Assets/Rentals/cultivator.jpg',
  'other machinery': 'Assets/Rentals/tractor-mahindra.jpg',
  others: 'Assets/Marketplace/Soil Testing Kit.jpg',
};

export function getCategoryDefaultImage(category = 'others') {
  const key = String(category).trim().toLowerCase();
  return CATEGORY_IMAGE_MAP[key] || 'Assets/Marketplace/organik npk.jpg';
}
