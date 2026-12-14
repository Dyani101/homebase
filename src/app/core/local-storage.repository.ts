import { Injectable } from '@angular/core';
import { isValidDate } from './domain';
import {
  ASSET_CATEGORIES,
  ActivityRecord,
  Asset,
  AssetCondition,
  AssetStatus,
  HomebaseDatabase,
  MaintenanceFrequency,
  MaintenanceOccurrence,
  MaintenancePriority,
  MaintenanceTask,
  Warranty
} from './models';

const STORAGE_KEY = 'homebase.database.v1';
const RECOVERY_PREFIX = 'homebase.recovery.';

export interface DatabaseLoadResult {
  database: HomebaseDatabase;
  warning: string | null;
  readOnly: boolean;
}

interface SanitizedDatabase {
  database: HomebaseDatabase;
  droppedRecords: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function text(value: unknown): value is string {
  return typeof value === 'string';
}

function money(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0;
}

function isOneOf<T extends string>(value: unknown, values: readonly T[]): value is T {
  return typeof value === 'string' && values.includes(value as T);
}

function sanitizeAsset(value: unknown): Asset | null {
  if (!isRecord(value)) return null;
  if (
    !text(value['id']) ||
    !text(value['name']) ||
    !value['name'].trim() ||
    !isOneOf(value['category'], ASSET_CATEGORIES) ||
    !isOneOf(value['condition'], ['excellent', 'good', 'fair', 'poor'] as const) ||
    !isOneOf(value['status'], ['active', 'archived'] as const) ||
    !text(value['purchaseDate']) ||
    (value['purchaseDate'] !== '' && !isValidDate(value['purchaseDate'])) ||
    !money(value['purchasePrice']) ||
    !text(value['createdAt']) ||
    !text(value['updatedAt'])
  ) {
    return null;
  }
  const optionalTextFields = ['description', 'brand', 'model', 'serialNumber'] as const;
  if (optionalTextFields.some((field) => !text(value[field]))) return null;
  return {
    id: value['id'],
    name: value['name'].trim(),
    category: value['category'],
    description: value['description'] as string,
    brand: value['brand'] as string,
    model: value['model'] as string,
    serialNumber: value['serialNumber'] as string,
    purchaseDate: value['purchaseDate'],
    purchasePrice: value['purchasePrice'],
    condition: value['condition'] as AssetCondition,
    status: value['status'] as AssetStatus,
    createdAt: value['createdAt'],
    updatedAt: value['updatedAt']
  };
}

function sanitizeWarranty(value: unknown, assetIds: Set<string>): Warranty | null {
  if (
    !isRecord(value) ||
    !text(value['id']) ||
    !text(value['assetId']) ||
    !assetIds.has(value['assetId']) ||
    !text(value['startDate']) ||
    !isValidDate(value['startDate']) ||
    !text(value['expiryDate']) ||
    !isValidDate(value['expiryDate']) ||
    value['expiryDate'] < value['startDate'] ||
    !text(value['provider']) ||
    !text(value['notes'])
  ) {
    return null;
  }
  return {
    id: value['id'],
    assetId: value['assetId'],
    startDate: value['startDate'],
    expiryDate: value['expiryDate'],
    provider: value['provider'],
    notes: value['notes']
  };
}

function sanitizeOccurrence(value: unknown): MaintenanceOccurrence | null {
  if (
    !isRecord(value) ||
    !text(value['id']) ||
    !text(value['scheduledDate']) ||
    !isValidDate(value['scheduledDate']) ||
    !text(value['completedDate']) ||
    !isValidDate(value['completedDate']) ||
    !text(value['notes']) ||
    !money(value['cost'])
  ) {
    return null;
  }
  return {
    id: value['id'],
    scheduledDate: value['scheduledDate'],
    completedDate: value['completedDate'],
    notes: value['notes'],
    cost: value['cost']
  };
}

function sanitizeTask(value: unknown, assetIds: Set<string>): MaintenanceTask | null {
  if (
    !isRecord(value) ||
    !text(value['id']) ||
    !text(value['assetId']) ||
    !assetIds.has(value['assetId']) ||
    !text(value['title']) ||
    !value['title'].trim() ||
    !text(value['description']) ||
    !text(value['dueDate']) ||
    !isValidDate(value['dueDate']) ||
    !text(value['scheduleAnchorDate']) ||
    !isValidDate(value['scheduleAnchorDate']) ||
    !isOneOf(value['frequency'], ['once', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly'] as const) ||
    !isOneOf(value['priority'], ['low', 'medium', 'high'] as const) ||
    typeof value['completed'] !== 'boolean' ||
    !Array.isArray(value['occurrences']) ||
    !text(value['createdAt'])
  ) {
    return null;
  }
  const occurrences = value['occurrences']
    .map(sanitizeOccurrence)
    .filter((entry): entry is MaintenanceOccurrence => entry !== null);
  return {
    id: value['id'],
    assetId: value['assetId'],
    title: value['title'].trim(),
    description: value['description'],
    dueDate: value['dueDate'],
    frequency: value['frequency'] as MaintenanceFrequency,
    scheduleAnchorDate: value['scheduleAnchorDate'],
    priority: value['priority'] as MaintenancePriority,
    completed: value['completed'],
    occurrences,
    createdAt: value['createdAt']
  };
}

function sanitizeActivity(value: unknown, assetIds: Set<string>): ActivityRecord | null {
  if (
    !isRecord(value) ||
    !text(value['id']) ||
    !text(value['assetId']) ||
    !assetIds.has(value['assetId']) ||
    !isOneOf(value['type'], ['repair', 'maintenance'] as const) ||
    !text(value['date']) ||
    !isValidDate(value['date']) ||
    !text(value['description']) ||
    !value['description'].trim() ||
    !money(value['cost']) ||
    !text(value['createdAt']) ||
    (value['maintenanceTaskId'] !== undefined && !text(value['maintenanceTaskId']))
  ) {
    return null;
  }
  return {
    id: value['id'],
    assetId: value['assetId'],
    type: value['type'],
    date: value['date'],
    description: value['description'].trim(),
    cost: value['cost'],
    ...(text(value['maintenanceTaskId']) ? { maintenanceTaskId: value['maintenanceTaskId'] } : {}),
    createdAt: value['createdAt']
  };
}

export function sanitizeDatabase(value: unknown): SanitizedDatabase | null {
  if (
    !isRecord(value) ||
    value['version'] !== 1 ||
    !Array.isArray(value['assets']) ||
    !Array.isArray(value['warranties']) ||
    !Array.isArray(value['maintenanceTasks']) ||
    !Array.isArray(value['activities'])
  ) {
    return null;
  }

  const assets = value['assets']
    .map(sanitizeAsset)
    .filter((entry): entry is Asset => entry !== null);
  const assetIds = new Set(assets.map((asset) => asset.id));
  const warranties = value['warranties']
    .map((entry) => sanitizeWarranty(entry, assetIds))
    .filter((entry): entry is Warranty => entry !== null);
  const maintenanceTasks = value['maintenanceTasks']
    .map((entry) => sanitizeTask(entry, assetIds))
    .filter((entry): entry is MaintenanceTask => entry !== null);
  const activities = value['activities']
    .map((entry) => sanitizeActivity(entry, assetIds))
    .filter((entry): entry is ActivityRecord => entry !== null);

  const database = { version: 1 as const, assets, warranties, maintenanceTasks, activities };
  const inputRecords =
    value['assets'].length +
    value['warranties'].length +
    value['maintenanceTasks'].length +
    value['activities'].length;
  const outputRecords =
    assets.length + warranties.length + maintenanceTasks.length + activities.length;
  const droppedOccurrences = value['maintenanceTasks'].reduce((count, task) => {
    if (!isRecord(task) || !Array.isArray(task['occurrences'])) return count;
    return (
      count +
      task['occurrences'].filter((occurrence) => sanitizeOccurrence(occurrence) === null).length
    );
  }, 0);
  return { database, droppedRecords: inputRecords - outputRecords + droppedOccurrences };
}

@Injectable({ providedIn: 'root' })
export class LocalStorageRepository {
  read(fallback: HomebaseDatabase): DatabaseLoadResult {
    try {
      const storage = globalThis.localStorage;
      const stored = storage.getItem(STORAGE_KEY);
      if (stored === null) {
        storage.setItem(STORAGE_KEY, JSON.stringify(fallback));
        return { database: fallback, warning: null, readOnly: false };
      }

      let parsed: unknown;
      try {
        parsed = JSON.parse(stored);
      } catch {
        return this.recover(storage, stored, fallback, 'Saved data was not valid JSON.');
      }

      const sanitized = sanitizeDatabase(parsed);
      if (!sanitized) {
        return this.recover(
          storage,
          stored,
          fallback,
          'Saved data uses an unsupported format or version.'
        );
      }
      if (sanitized.droppedRecords > 0) {
        return this.recover(
          storage,
          stored,
          sanitized.database,
          `${sanitized.droppedRecords} invalid saved record(s) were removed.`
        );
      }
      return { database: sanitized.database, warning: null, readOnly: false };
    } catch (error) {
      return {
        database: fallback,
        warning: `Browser storage could not be read or initialized: ${errorMessage(error)}`,
        readOnly: false
      };
    }
  }

  save(database: HomebaseDatabase): void {
    globalThis.localStorage.setItem(STORAGE_KEY, JSON.stringify(database));
  }

  private recover(
    storage: Storage,
    raw: string,
    database: HomebaseDatabase,
    reason: string
  ): DatabaseLoadResult {
    const backupKey = `${RECOVERY_PREFIX}${new Date().toISOString()}`;
    try {
      storage.setItem(backupKey, raw);
      storage.setItem(STORAGE_KEY, JSON.stringify(database));
      return {
        database,
        warning: `${reason} A recovery copy was saved in this browser as "${backupKey}".`,
        readOnly: false
      };
    } catch (error) {
      return {
        database,
        warning: `${reason} The original data was left untouched because a recovery copy could not be saved: ${errorMessage(error)}`,
        readOnly: true
      };
    }
  }
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Unknown storage error';
}
