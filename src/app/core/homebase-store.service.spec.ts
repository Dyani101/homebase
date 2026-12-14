import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { HomebaseStore, DomainValidationError } from './homebase-store.service';
import { LocalStorageRepository } from './local-storage.repository';
import { AssetDraft, MaintenanceDraft } from './models';

function draft(name = 'Hallway lamp'): AssetDraft {
  return {
    name,
    category: 'Other',
    description: 'A warm reading light.',
    brand: 'Made-up Works',
    model: 'MW-12',
    serialNumber: 'MW12-FAKE',
    purchaseDate: '2024-04-02',
    purchasePrice: 48.5,
    condition: 'good',
    status: 'in-use',
    warrantyStartDate: '2024-04-02',
    warrantyExpiryDate: '2026-04-02',
    warrantyProvider: 'Made-up Works',
    warrantyNotes: 'Fictional seed-style coverage.'
  };
}

describe('HomebaseStore', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [HomebaseStore, LocalStorageRepository] });
  });

  it('creates and updates assets while retaining identity and warranty association', () => {
    const store = TestBed.inject(HomebaseStore);
    const created = store.saveAsset(draft());
    const originalCreatedAt = created.createdAt;

    const updated = store.saveAsset(
      { ...draft('Reading lamp'), purchasePrice: 52.75, warrantyNotes: 'Keep the paper receipt.' },
      created.id
    );

    expect(updated.id).toBe(created.id);
    expect(updated.createdAt).toBe(originalCreatedAt);
    expect(updated.name).toBe('Reading lamp');
    expect(store.warrantyForAsset(created.id)?.notes).toBe('Keep the paper receipt.');
    expect(JSON.parse(localStorage.getItem('homebase.database.v2') ?? '{}').assets).toContainEqual(updated);
  });

  it('rejects invalid asset updates without mutating saved state', () => {
    const store = TestBed.inject(HomebaseStore);
    const created = store.saveAsset(draft());

    expect(() => store.saveAsset({ ...draft(), purchasePrice: -1 }, created.id)).toThrow(
      DomainValidationError
    );
    expect(store.assetById(created.id)?.purchasePrice).toBe(48.5);
  });

  it('records a recurring completion and advances the same task from its schedule anchor', () => {
    const store = TestBed.inject(HomebaseStore);
    const draftTask: MaintenanceDraft = {
      assetId: 'asset-washer',
      title: 'Clean the filter',
      description: 'Remove lint.',
      dueDate: '2026-01-31',
      frequency: 'monthly',
      priority: 'medium'
    };
    const task = store.addMaintenanceTask(draftTask);

    const updated = store.completeMaintenance(task.id, {
      completedDate: '2026-05-15',
      notes: 'Filter cleared.',
      cost: 12.5
    });

    expect(updated.id).toBe(task.id);
    expect(updated.completed).toBe(false);
    expect(updated.dueDate).toBe('2026-05-31');
    expect(updated.occurrences).toHaveLength(1);
    expect(updated.occurrences[0].scheduledDate).toBe('2026-01-31');
    expect(store.activitiesForAsset(task.assetId).at(-1)?.cost).toBe(12.5);
  });

  it('archives assets without removing their warranty or activity history', () => {
    const store = TestBed.inject(HomebaseStore);
    const before = store.database().activities.length;

    store.setAssetArchived('asset-washer', true);

    expect(store.activeAssets().some((asset) => asset.id === 'asset-washer')).toBe(false);
    expect(store.archivedAssets().some((asset) => asset.id === 'asset-washer')).toBe(true);
    expect(store.warrantyForAsset('asset-washer')).toBeDefined();
    expect(store.database().activities.length).toBe(before);
    store.setAssetArchived('asset-washer', false);
    expect(store.assetById('asset-washer')?.status).toBe('in-use');
    expect(store.assetById('asset-washer')?.archivedAt).toBeNull();
  });
});
