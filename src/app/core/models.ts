export const ASSET_CATEGORIES = [
  'Appliances',
  'Electronics',
  'Furniture',
  'Home systems',
  'Outdoor',
  'Vehicles',
  'Other'
] as const;

export type AssetCategory = (typeof ASSET_CATEGORIES)[number];
export type AssetCondition = 'excellent' | 'good' | 'fair' | 'poor';
export type AssetStatus = 'in-use' | 'needs-repair' | 'stored';
export type MaintenanceFrequency = 'once' | 'daily' | 'weekly' | 'monthly' | 'quarterly' | 'yearly';
export type MaintenancePriority = 'low' | 'medium' | 'high';
export type ActivityType = 'repair' | 'maintenance';

export interface Asset {
  id: string;
  name: string;
  category: AssetCategory;
  description: string;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: string;
  purchasePrice: number;
  condition: AssetCondition;
  status: AssetStatus;
  archivedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AssetDraft {
  name: string;
  category: AssetCategory;
  description: string;
  brand: string;
  model: string;
  serialNumber: string;
  purchaseDate: string;
  purchasePrice: number;
  condition: AssetCondition;
  status: AssetStatus;
  warrantyStartDate: string;
  warrantyExpiryDate: string;
  warrantyProvider: string;
  warrantyNotes: string;
}

export interface Warranty {
  id: string;
  assetId: string;
  startDate: string;
  expiryDate: string;
  provider: string;
  notes: string;
}

export interface MaintenanceOccurrence {
  id: string;
  scheduledDate: string;
  completedDate: string;
  notes: string;
  cost: number;
}

export interface MaintenanceTask {
  id: string;
  assetId: string;
  title: string;
  description: string;
  dueDate: string;
  frequency: MaintenanceFrequency;
  scheduleAnchorDate: string;
  priority: MaintenancePriority;
  completed: boolean;
  occurrences: MaintenanceOccurrence[];
  createdAt: string;
}

export interface MaintenanceDraft {
  assetId: string;
  title: string;
  description: string;
  dueDate: string;
  frequency: MaintenanceFrequency;
  priority: MaintenancePriority;
}

export interface ActivityRecord {
  id: string;
  assetId: string;
  type: ActivityType;
  date: string;
  description: string;
  cost: number;
  maintenanceTaskId?: string;
  createdAt: string;
}

export interface RepairDraft {
  assetId: string;
  date: string;
  description: string;
  cost: number;
}

export interface HomebaseDatabase {
  version: 2;
  assets: Asset[];
  warranties: Warranty[];
  maintenanceTasks: MaintenanceTask[];
  activities: ActivityRecord[];
}

export interface DashboardSummary {
  assetCount: number;
  categoryCounts: { category: AssetCategory; count: number }[];
  upcomingMaintenanceCount: number;
  overdueMaintenanceCount: number;
  expiringWarrantyCount: number;
  totalMaintenanceCosts: number;
  recentActivity: ActivityRecord[];
  attentionItems: { id: string; label: string; detail: string; href: string }[];
}
