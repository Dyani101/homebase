import {
  ASSET_CATEGORIES,
  ActivityRecord,
  Asset,
  AssetDraft,
  DashboardSummary,
  HomebaseDatabase,
  MaintenanceDraft,
  MaintenanceFrequency,
  MaintenanceTask,
  RepairDraft
} from './models';

const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 24 * 60 * 60 * 1000;

export function isValidDate(value: string): boolean {
  const match = DATE_PATTERN.exec(value);
  if (!match) return false;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    Number.isFinite(date.getTime()) &&
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function todayISO(now = new Date()): string {
  return [
    now.getFullYear().toString().padStart(4, '0'),
    (now.getMonth() + 1).toString().padStart(2, '0'),
    now.getDate().toString().padStart(2, '0')
  ].join('-');
}

export function addDays(dateText: string, days: number): string {
  if (!isValidDate(dateText) || !Number.isInteger(days)) {
    throw new RangeError('A valid date and whole number of days are required.');
  }
  const date = new Date(`${dateText}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function nextScheduledDate(
  dueDate: string,
  frequency: MaintenanceFrequency,
  anchorDate = dueDate
): string {
  if (!isValidDate(dueDate) || !isValidDate(anchorDate)) {
    throw new RangeError('A valid due date and schedule anchor are required.');
  }
  if (frequency === 'once') return dueDate;
  if (frequency === 'weekly') return addDays(dueDate, 7);
  if (frequency === 'daily') return addDays(dueDate, 1);

  const current = new Date(`${dueDate}T00:00:00Z`);
  const anchor = new Date(`${anchorDate}T00:00:00Z`);
  const monthStep = frequency === 'monthly' ? 1 : frequency === 'quarterly' ? 3 : 12;
  const targetMonthIndex = current.getUTCFullYear() * 12 + current.getUTCMonth() + monthStep;
  const targetYear = Math.floor(targetMonthIndex / 12);
  const targetMonth = targetMonthIndex % 12;
  const anchorDay = anchor.getUTCDate();
  const daysInMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const targetDay = Math.min(anchorDay, daysInMonth);
  return new Date(Date.UTC(targetYear, targetMonth, targetDay)).toISOString().slice(0, 10);
}

export function nextUnmissedDueDate(
  dueDate: string,
  frequency: MaintenanceFrequency,
  anchorDate: string,
  completedDate: string
): string {
  if (!isValidDate(completedDate)) {
    throw new RangeError('A valid completion date is required.');
  }
  if (frequency === 'once') return dueDate;
  let next = nextScheduledDate(dueDate, frequency, anchorDate);
  let advances = 0;
  while (next <= completedDate) {
    next = nextScheduledDate(next, frequency, anchorDate);
    advances += 1;
    if (advances > 10_000) {
      throw new RangeError('The maintenance schedule is outside the supported date range.');
    }
  }
  return next;
}

export function validateAssetDraft(draft: AssetDraft): string[] {
  const errors: string[] = [];
  if (!draft.name.trim()) errors.push('Give this asset a name.');
  if (!ASSET_CATEGORIES.includes(draft.category)) errors.push('Choose a valid category.');
  if (!['in-use', 'needs-repair', 'stored'].includes(draft.status)) {
    errors.push('Choose a valid asset status.');
  }
  if (!Number.isFinite(draft.purchasePrice) || draft.purchasePrice < 0) {
    errors.push('Purchase price must be zero or more.');
  }
  if (draft.purchaseDate && !isValidDate(draft.purchaseDate)) {
    errors.push('Enter a valid purchase date.');
  } else if (draft.purchaseDate && draft.purchaseDate > todayISO()) {
    errors.push('Purchase date cannot be in the future.');
  }
  const hasWarrantyDate = Boolean(draft.warrantyStartDate || draft.warrantyExpiryDate);
  if (hasWarrantyDate && (!isValidDate(draft.warrantyStartDate) || !isValidDate(draft.warrantyExpiryDate))) {
    errors.push('Enter both valid warranty dates.');
  } else if (hasWarrantyDate && draft.warrantyExpiryDate < draft.warrantyStartDate) {
    errors.push('Warranty expiry must be on or after its start date.');
  }
  return errors;
}

export function validateMaintenanceDraft(
  draft: MaintenanceDraft,
  assets: Asset[]
): string[] {
  const errors: string[] = [];
  if (!assets.some((asset) => asset.id === draft.assetId && asset.archivedAt === null)) {
    errors.push('Choose an active asset.');
  }
  if (!draft.title.trim()) errors.push('Give this task a title.');
  if (!isValidDate(draft.dueDate)) errors.push('Enter a valid due date.');
  if (!['once', 'daily', 'weekly', 'monthly', 'quarterly', 'yearly'].includes(draft.frequency)) {
    errors.push('Choose a valid repeat schedule.');
  }
  if (!['low', 'medium', 'high'].includes(draft.priority)) {
    errors.push('Choose a valid priority.');
  }
  return errors;
}

export function validateRepairDraft(draft: RepairDraft, assets: Asset[]): string[] {
  const errors: string[] = [];
  if (!assets.some((asset) => asset.id === draft.assetId && asset.archivedAt === null)) {
    errors.push('Choose an active asset.');
  }
  if (!draft.description.trim()) errors.push('Describe the repair.');
  if (!isValidDate(draft.date) || draft.date > todayISO()) {
    errors.push('Enter a valid repair date that is not in the future.');
  }
  if (!Number.isFinite(draft.cost) || draft.cost < 0) {
    errors.push('Repair cost must be zero or more.');
  }
  return errors;
}

export function calculateAssetCosts(assetId: string, activities: ActivityRecord[]): number {
  return roundMoney(
    activities
      .filter((activity) => activity.assetId === assetId)
      .reduce((sum, activity) => sum + activity.cost, 0)
  );
}

export function calculateDashboard(
  database: HomebaseDatabase,
  now: Date
): DashboardSummary {
  const today = todayISO(now);
  const horizon = addDays(today, 30);
  const activeAssets = database.assets.filter((asset) => asset.archivedAt === null);
  const activeAssetIds = new Set(activeAssets.map((asset) => asset.id));
  const warrantiesByAsset = new Map(database.assets.map((asset) => [asset.id, asset.name]));
  const dueTasks = database.maintenanceTasks.filter(
    (task) => !task.completed && task.dueDate <= horizon
  );
  const overdueTasks = dueTasks.filter((task) => task.dueDate < today);
  const upcomingTasks = dueTasks.filter((task) => task.dueDate >= today);
  const expiringWarranties = database.warranties.filter(
    (warranty) =>
      activeAssetIds.has(warranty.assetId) &&
      warranty.expiryDate >= today &&
      warranty.expiryDate <= horizon
  );

  const categoryCounts = ASSET_CATEGORIES.map((category) => ({
    category,
    count: activeAssets.filter((asset) => asset.category === category).length
  })).filter((item) => item.count > 0);

  const attentionItems = [
    ...activeAssets
      .filter((asset) => asset.status === 'needs-repair')
      .map((asset) => ({
        id: `asset-${asset.id}`,
        label: asset.name,
        detail: 'Marked as needing repair',
        href: '/assets'
      })),
    ...overdueTasks.map((task) => ({
      id: `task-${task.id}`,
      label: task.title,
      detail: `Overdue · ${warrantiesByAsset.get(task.assetId) ?? 'Asset'}`,
      href: '/maintenance'
    })),
    ...expiringWarranties.map((warranty) => ({
      id: `warranty-${warranty.id}`,
      label: `${warrantiesByAsset.get(warranty.assetId) ?? 'Asset'} warranty`,
      detail: `Expires ${formatDate(warranty.expiryDate)}`,
      href: '/warranties'
    }))
  ];

  return {
    assetCount: activeAssets.length,
    categoryCounts,
    upcomingMaintenanceCount: upcomingTasks.length,
    overdueMaintenanceCount: overdueTasks.length,
    expiringWarrantyCount: expiringWarranties.length,
    totalMaintenanceCosts: roundMoney(
      database.activities.reduce((sum, activity) => sum + activity.cost, 0)
    ),
    recentActivity: [...database.activities]
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt.localeCompare(a.createdAt))
      .slice(0, 5),
    attentionItems
  };
}

export function formatDate(dateText: string): string {
  if (!isValidDate(dateText)) return dateText;
  const [year, month, day] = dateText.split('-').map(Number);
  return new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', year: 'numeric' }).format(
    new Date(year, month - 1, day)
  );
}

export function daysUntil(dateText: string, from = todayISO()): number | null {
  if (!isValidDate(dateText) || !isValidDate(from)) return null;
  return Math.round((Date.parse(`${dateText}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY_MS);
}

export function roundMoney(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

export function getTaskFrequencyLabel(frequency: MaintenanceFrequency): string {
  return {
    once: 'Once',
    daily: 'Daily',
    weekly: 'Weekly',
    monthly: 'Monthly',
    quarterly: 'Every 3 months',
    yearly: 'Yearly'
  }[frequency];
}
