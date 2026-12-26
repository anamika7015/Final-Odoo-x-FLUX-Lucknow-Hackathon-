import { describe, expect, it } from 'vitest';
import { getCurrentFarmingSeason, getSeasonalEquipment } from './seasonalRecommendations';

describe('seasonal equipment recommendations', () => {
  it('selects a broad season from the calendar month', () => {
    expect(getCurrentFarmingSeason(new Date('2026-07-15T12:00:00Z'))).toBe('kharif');
    expect(getCurrentFarmingSeason(new Date('2026-12-15T12:00:00Z'))).toBe('rabi');
    expect(getCurrentFarmingSeason(new Date('2026-04-15T12:00:00Z'))).toBe('zaid');
  });

  it('matches season categories against available real listings only', () => {
    const equipment = [
      { _id: 'available', categoryId: { slug: 'combine-harvester' }, availability: { isAvailable: true } },
      { _id: 'reserved', categoryId: { slug: 'combine-harvester' }, availability: { isAvailable: false } },
      { _id: 'other-season', categoryId: { slug: 'water-pump' }, availability: { isAvailable: true } },
    ];

    expect(getSeasonalEquipment(equipment, 'rabi').map((item) => item._id)).toEqual(['available']);
  });
});
