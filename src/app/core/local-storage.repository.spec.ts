import { beforeEach, describe, expect, it, vi } from 'vitest';
import { createSampleDatabase } from './seed-data';
import { LocalStorageRepository } from './local-storage.repository';

const STORAGE_KEY = 'homebase.database.v2';

describe('LocalStorageRepository', () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it('seeds an empty browser store and restores saved data on the next read', () => {
    const repository = new LocalStorageRepository();
    const sample = createSampleDatabase(new Date('2026-06-01T12:00:00'));

    const first = repository.read(sample);
    expect(first.warning).toBeNull();
    expect(first.database.assets.length).toBeGreaterThan(0);

    const restored = repository.read(createSampleDatabase(new Date('2026-06-02T12:00:00')));
    expect(restored.warning).toBeNull();
    expect(restored.database).toEqual(sample);
  });

  it('preserves malformed data in a recovery key before replacing it with usable sample data', () => {
    const malformed = '{"version":';
    localStorage.setItem(STORAGE_KEY, malformed);
    const sample = createSampleDatabase(new Date('2026-06-01T12:00:00'));

    const result = new LocalStorageRepository().read(sample);

    expect(result.warning).toContain('not valid JSON');
    expect(result.readOnly).toBe(false);
    expect(result.database).toEqual(sample);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(sample));
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith('homebase.recovery.'));
    expect(backupKey).toBeDefined();
    expect(localStorage.getItem(backupKey!)).toBe(malformed);
  });

  it('backs up data written with an incompatible schema version', () => {
    const incompatible = JSON.stringify({ version: 77, assets: [], warranties: [], maintenanceTasks: [], activities: [] });
    localStorage.setItem(STORAGE_KEY, incompatible);

    const result = new LocalStorageRepository().read(createSampleDatabase());

    expect(result.warning).toContain('unsupported format or version');
    const backupKey = Object.keys(localStorage).find((key) => key.startsWith('homebase.recovery.'));
    expect(backupKey).toBeDefined();
    expect(localStorage.getItem(backupKey!)).toBe(incompatible);
  });

  it('migrates schema v1 assets while preserving archive lifecycle and linked records', () => {
    const sample = createSampleDatabase(new Date('2026-06-01T12:00:00'));
    const legacy = {
      ...sample,
      version: 1,
      assets: sample.assets.map(({ status, archivedAt: _archivedAt, ...asset }) => ({
        ...asset,
        status: asset.id === 'asset-washer' ? 'archived' : 'active'
      }))
    };
    localStorage.setItem('homebase.database.v1', JSON.stringify(legacy));

    const result = new LocalStorageRepository().read(createSampleDatabase());

    expect(result.warning).toContain('upgraded to schema v2');
    expect(result.database.version).toBe(2);
    expect(result.database.assets.find((asset) => asset.id === 'asset-washer')).toMatchObject({
      status: 'in-use',
      archivedAt: sample.assets.find((asset) => asset.id === 'asset-washer')?.updatedAt
    });
    expect(result.database.activities).toEqual(sample.activities);
    expect(localStorage.getItem(STORAGE_KEY)).toBe(JSON.stringify(result.database));
  });

  it('drops invalid individual records while keeping valid records and warning the user', () => {
    const sample = createSampleDatabase(new Date('2026-06-01T12:00:00'));
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...sample, assets: [...sample.assets, { id: 'bad', name: '' }] })
    );

    const result = new LocalStorageRepository().read(sample);

    expect(result.database.assets).toEqual(sample.assets);
    expect(result.warning).toContain('1 invalid saved record');
    expect(
      Object.keys(localStorage).some((key) => key.startsWith('homebase.recovery.'))
    ).toBe(true);
  });

  it('does not silently replace data when a recovery backup cannot be written', () => {
    const raw = '{"version":';
    localStorage.setItem(STORAGE_KEY, raw);
    const originalSetItem = Storage.prototype.setItem;
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation((key, value) => {
      if (key.startsWith('homebase.recovery.')) throw new DOMException('Storage full', 'QuotaExceededError');
      originalSetItem.call(localStorage, key, value);
    });

    const result = new LocalStorageRepository().read(createSampleDatabase());

    expect(result.readOnly).toBe(true);
    expect(result.warning).toContain('original data was left untouched');
    expect(localStorage.getItem(STORAGE_KEY)).toBe(raw);
    setItem.mockRestore();
  });
});
