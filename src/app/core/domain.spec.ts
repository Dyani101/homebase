import { describe, expect, it } from 'vitest';
import {
  calculateAssetCosts,
  calculateDashboard,
  isValidDate,
  nextScheduledDate,
  nextUnmissedDueDate,
  validateAssetDraft
} from './domain';
import { Asset, AssetDraft, HomebaseDatabase } from './models';

const asset: Asset = {
  id: 'asset-1',
  name: 'Washer',
  category: 'Appliances',
  description: '',
  brand: '',
  model: '',
  serialNumber: '',
  purchaseDate: '2024-01-01',
  purchasePrice: 500,
  condition: 'good',
  status: 'in-use',
  archivedAt: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z'
};

const validDraft: AssetDraft = {
  name: 'Washer',
  category: 'Appliances',
  description: '',
  brand: '',
  model: '',
  serialNumber: '',
  purchaseDate: '2024-01-01',
  purchasePrice: 500,
  condition: 'good',
  status: 'in-use',
  warrantyStartDate: '',
  warrantyExpiryDate: '',
  warrantyProvider: '',
  warrantyNotes: ''
};

const emptyDatabase: HomebaseDatabase = {
  version: 2,
  assets: [asset],
  warranties: [],
  maintenanceTasks: [],
  activities: []
};

describe('household domain rules', () => {
  it('accepts real calendar dates and rejects impossible or malformed dates', () => {
    expect(isValidDate('2024-02-29')).toBe(true);
    expect(isValidDate('2025-02-29')).toBe(false);
    expect(isValidDate('2026-13-01')).toBe(false);
    expect(isValidDate('26-01-01')).toBe(false);
  });

  it('validates asset dates and non-negative purchase amounts', () => {
    expect(validateAssetDraft(validDraft)).toEqual([]);
    expect(
      validateAssetDraft({
        ...validDraft,
        purchasePrice: -0.01,
        purchaseDate: '2026-02-30'
      })
    ).toEqual(['Purchase price must be zero or more.', 'Enter a valid purchase date.']);
    expect(
      validateAssetDraft({
        ...validDraft,
        warrantyStartDate: '2025-04-01',
        warrantyExpiryDate: '2025-03-31'
      })
    ).toContain('Warranty expiry must be on or after its start date.');
  });

  it('keeps a monthly schedule anchored to its original day across short months', () => {
    expect(nextScheduledDate('2026-01-31', 'monthly', '2026-01-31')).toBe('2026-02-28');
    expect(nextScheduledDate('2026-02-28', 'monthly', '2026-01-31')).toBe('2026-03-31');
    expect(nextScheduledDate('2024-02-29', 'yearly', '2024-02-29')).toBe('2025-02-28');
    expect(nextScheduledDate('2025-02-28', 'yearly', '2024-02-29')).toBe('2026-02-28');
  });

  it('advances recurring maintenance past missed cycles without duplicating tasks', () => {
    expect(
      nextUnmissedDueDate('2026-01-31', 'monthly', '2026-01-31', '2026-05-15')
    ).toBe('2026-05-31');
    expect(
      nextUnmissedDueDate('2026-03-01', 'weekly', '2026-03-01', '2026-03-02')
    ).toBe('2026-03-08');
    expect(
      nextUnmissedDueDate('2026-03-01', 'once', '2026-03-01', '2026-03-02')
    ).toBe('2026-03-01');
  });

  it('calculates upcoming warranties and household care costs from records', () => {
    const database: HomebaseDatabase = {
      ...emptyDatabase,
      warranties: [
        { id: 'today', assetId: asset.id, startDate: '2025-06-01', expiryDate: '2026-06-01', provider: '', notes: '' },
        { id: 'soon', assetId: asset.id, startDate: '2025-06-02', expiryDate: '2026-06-30', provider: '', notes: '' },
        { id: 'later', assetId: asset.id, startDate: '2025-06-03', expiryDate: '2026-07-02', provider: '', notes: '' },
        { id: 'past', assetId: asset.id, startDate: '2024-01-01', expiryDate: '2026-05-31', provider: '', notes: '' }
      ],
      activities: [
        { id: 'repair', assetId: asset.id, type: 'repair', date: '2026-05-01', description: 'Seal', cost: 45.25, createdAt: '2026-05-01T00:00:00.000Z' },
        { id: 'service', assetId: asset.id, type: 'maintenance', date: '2026-05-02', description: 'Service', cost: 75, createdAt: '2026-05-02T00:00:00.000Z' }
      ]
    };
    const summary = calculateDashboard(database, new Date(2026, 5, 1, 12));
    expect(summary.expiringWarrantyCount).toBe(2);
    expect(summary.totalMaintenanceCosts).toBe(120.25);
    expect(calculateAssetCosts(asset.id, database.activities)).toBe(120.25);
  });

  it('surfaces active assets marked as needing repair in dashboard attention', () => {
    const needsRepair = { ...asset, id: 'asset-needs-repair', name: 'Garden mower', status: 'needs-repair' as const };
    const summary = calculateDashboard(
      { ...emptyDatabase, assets: [asset, needsRepair] },
      new Date(2026, 5, 1, 12)
    );

    expect(summary.assetCount).toBe(2);
    expect(summary.attentionItems).toContainEqual({
      id: 'asset-asset-needs-repair',
      label: 'Garden mower',
      detail: 'Marked as needing repair',
      href: '/assets'
    });
  });
});
