export const FARMING_SEASONS = [
  { id: 'kharif', name: 'Kharif', months: 'June–October' },
  { id: 'rabi', name: 'Rabi', months: 'November–February' },
  { id: 'zaid', name: 'Zaid', months: 'March–May' },
];

export const SEASONAL_CATEGORY_SLUGS = {
  kharif: ['tractor-rotavator', 'seed-drill', 'water-pump', 'battery-sprayer'],
  rabi: ['tractor-rotavator', 'seed-drill', 'combine-harvester', 'straw-reaper'],
  zaid: ['water-pump', 'battery-sprayer', 'small-agricultural-tools'],
};

export function getCurrentFarmingSeason(date = new Date()) {
  const month = date.getMonth();
  if (month >= 5 && month <= 9) return 'kharif';
  if (month >= 10 || month <= 1) return 'rabi';
  return 'zaid';
}

export function getSeasonalEquipment(items, seasonId) {
  const categorySlugs = new Set(SEASONAL_CATEGORY_SLUGS[seasonId] || []);
  return items.filter(
    (item) => item.availability?.isAvailable && categorySlugs.has(item.categoryId?.slug)
  );
}
