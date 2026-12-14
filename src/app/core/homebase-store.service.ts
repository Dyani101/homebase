import { Injectable, computed, inject, signal } from '@angular/core';
import {
  calculateAssetCosts,
  calculateDashboard,
  isValidDate,
  nextUnmissedDueDate,
  roundMoney,
  todayISO,
  validateAssetDraft,
  validateMaintenanceDraft,
  validateRepairDraft
} from './domain';
import { LocalStorageRepository } from './local-storage.repository';
import {
  ActivityRecord,
  Asset,
  AssetDraft,
  DashboardSummary,
  HomebaseDatabase,
  MaintenanceDraft,
  MaintenanceOccurrence,
  MaintenanceTask,
  RepairDraft,
  Warranty
} from './models';
import { createSampleDatabase } from './seed-data';

export class DomainValidationError extends Error {
  constructor(readonly errors: string[]) {
    super(errors.join(' '));
    this.name = 'DomainValidationError';
  }
}

function createId(prefix: string): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}-${crypto.randomUUID()}`;
  }
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function timestamp(): string {
  return new Date().toISOString();
}

@Injectable({ providedIn: 'root' })
export class HomebaseStore {
  private readonly repository = inject(LocalStorageRepository);
  private readonly initialLoad = this.repository.read(createSampleDatabase());
  private readonly readOnly = signal(this.initialLoad.readOnly);

  readonly database = signal<HomebaseDatabase>(this.initialLoad.database);
  readonly storageWarning = signal<string | null>(this.initialLoad.warning);
  readonly message = signal<string | null>(null);
  readonly dashboard = computed<DashboardSummary>(() =>
    calculateDashboard(this.database(), new Date())
  );
  readonly activeAssets = computed(() =>
    this.database().assets.filter((asset) => asset.archivedAt === null)
  );
  readonly archivedAssets = computed(() =>
    this.database().assets.filter((asset) => asset.archivedAt !== null)
  );
  readonly upcomingTasks = computed(() =>
    [...this.database().maintenanceTasks]
      .filter((task) => !task.completed)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))
  );
  readonly activities = computed(() =>
    [...this.database().activities].sort(
      (a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt)
    )
  );

  assetById(id: string): Asset | undefined {
    return this.database().assets.find((asset) => asset.id === id);
  }

  warrantyForAsset(assetId: string): Warranty | undefined {
    return this.database().warranties.find((warranty) => warranty.assetId === assetId);
  }

  activitiesForAsset(assetId: string): ActivityRecord[] {
    return this.activities().filter((activity) => activity.assetId === assetId);
  }

  tasksForAsset(assetId: string): MaintenanceTask[] {
    return this.database()
      .maintenanceTasks.filter((task) => task.assetId === assetId)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  }

  costsForAsset(assetId: string): number {
    return calculateAssetCosts(assetId, this.database().activities);
  }

  saveAsset(draft: AssetDraft, id?: string): Asset {
    const errors = validateAssetDraft(draft);
    if (errors.length) throw new DomainValidationError(errors);

    const existing = id ? this.assetById(id) : undefined;
    if (id && !existing) throw new DomainValidationError(['This asset could not be found.']);
    const now = timestamp();
    const asset: Asset = {
      id: existing?.id ?? createId('asset'),
      name: draft.name.trim(),
      category: draft.category,
      description: draft.description.trim(),
      brand: draft.brand.trim(),
      model: draft.model.trim(),
      serialNumber: draft.serialNumber.trim(),
      purchaseDate: draft.purchaseDate,
      purchasePrice: roundMoney(draft.purchasePrice),
      condition: draft.condition,
      status: draft.status,
      archivedAt: existing?.archivedAt ?? null,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now
    };

    const currentWarranty = this.warrantyForAsset(asset.id);
    const warranties = this.database().warranties.filter(
      (warranty) => warranty.assetId !== asset.id
    );
    if (draft.warrantyStartDate && draft.warrantyExpiryDate) {
      warranties.push({
        id: currentWarranty?.id ?? createId('warranty'),
        assetId: asset.id,
        startDate: draft.warrantyStartDate,
        expiryDate: draft.warrantyExpiryDate,
        provider: draft.warrantyProvider.trim(),
        notes: draft.warrantyNotes.trim()
      });
    }

    this.commit((previous) => ({
      ...previous,
      assets: existing
        ? previous.assets.map((item) => (item.id === asset.id ? asset : item))
        : [...previous.assets, asset],
      warranties
    }));
    return asset;
  }

  setAssetArchived(id: string, archived: boolean): void {
    const existing = this.assetById(id);
    if (!existing) throw new DomainValidationError(['This asset could not be found.']);
    const updated = {
      ...existing,
      archivedAt: archived ? timestamp() : null,
      updatedAt: timestamp()
    };
    this.commit((previous) => ({
      ...previous,
      assets: previous.assets.map((asset) => (asset.id === id ? updated : asset))
    }));
  }

  addMaintenanceTask(draft: MaintenanceDraft): MaintenanceTask {
    const errors = validateMaintenanceDraft(draft, this.database().assets);
    if (errors.length) throw new DomainValidationError(errors);
    const task: MaintenanceTask = {
      id: createId('task'),
      assetId: draft.assetId,
      title: draft.title.trim(),
      description: draft.description.trim(),
      dueDate: draft.dueDate,
      frequency: draft.frequency,
      scheduleAnchorDate: draft.dueDate,
      priority: draft.priority,
      completed: false,
      occurrences: [],
      createdAt: timestamp()
    };
    this.commit((previous) => ({
      ...previous,
      maintenanceTasks: [...previous.maintenanceTasks, task]
    }));
    return task;
  }

  completeMaintenance(
    taskId: string,
    details: { completedDate: string; notes: string; cost: number }
  ): MaintenanceTask {
    const task = this.database().maintenanceTasks.find((item) => item.id === taskId);
    if (!task || task.completed) {
      throw new DomainValidationError(['This maintenance task is no longer active.']);
    }
    if (!isValidDate(details.completedDate) || details.completedDate > todayISO()) {
      throw new DomainValidationError(['Enter a valid completion date.']);
    }
    if (!Number.isFinite(details.cost) || details.cost < 0) {
      throw new DomainValidationError(['Completion cost must be zero or more.']);
    }

    const occurrence: MaintenanceOccurrence = {
      id: createId('occurrence'),
      scheduledDate: task.dueDate,
      completedDate: details.completedDate,
      notes: details.notes.trim(),
      cost: roundMoney(details.cost)
    };
    const recurring = task.frequency !== 'once';
    const updated: MaintenanceTask = {
      ...task,
      dueDate: recurring
        ? nextUnmissedDueDate(
            task.dueDate,
            task.frequency,
            task.scheduleAnchorDate,
            details.completedDate
          )
        : task.dueDate,
      completed: !recurring,
      occurrences: [...task.occurrences, occurrence]
    };
    const activity: ActivityRecord = {
      id: createId('activity'),
      assetId: task.assetId,
      type: 'maintenance',
      date: details.completedDate,
      description: details.notes.trim() || task.title,
      cost: occurrence.cost,
      maintenanceTaskId: task.id,
      createdAt: timestamp()
    };

    this.commit((previous) => ({
      ...previous,
      maintenanceTasks: previous.maintenanceTasks.map((item) =>
        item.id === task.id ? updated : item
      ),
      activities: [...previous.activities, activity]
    }));
    return updated;
  }

  addRepair(draft: RepairDraft): ActivityRecord {
    const errors = validateRepairDraft(draft, this.database().assets);
    if (errors.length) throw new DomainValidationError(errors);
    const activity: ActivityRecord = {
      id: createId('activity'),
      assetId: draft.assetId,
      type: 'repair',
      date: draft.date,
      description: draft.description.trim(),
      cost: roundMoney(draft.cost),
      createdAt: timestamp()
    };
    this.commit((previous) => ({
      ...previous,
      activities: [...previous.activities, activity]
    }));
    return activity;
  }

  resetToSampleData(): void {
    this.commit(() => createSampleDatabase());
  }

  notify(message: string): void {
    this.message.set(message);
    setTimeout(() => {
      if (this.message() === message) this.message.set(null);
    }, 3200);
  }

  private commit(updater: (previous: HomebaseDatabase) => HomebaseDatabase): void {
    const next = updater(this.database());
    this.database.set(next);
    if (this.readOnly()) {
      this.storageWarning.update(
        (warning) =>
          `${warning ?? 'Browser storage is not writable.'} This change is available only in the current session.`
      );
      return;
    }
    try {
      this.repository.save(next);
      this.storageWarning.set(null);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Unknown storage error';
      this.storageWarning.set(
        `Your change is visible now but could not be saved in this browser: ${detail}`
      );
    }
  }
}
