import { addDays, todayISO } from './domain';
import { HomebaseDatabase } from './models';

export function createSampleDatabase(now = new Date()): HomebaseDatabase {
  const today = todayISO(now);
  const stamp = now.toISOString();

  const assets = [
    {
      id: 'asset-washer',
      name: 'Front-load washer',
      category: 'Appliances' as const,
      description: 'Quiet 9 kg washer in the utility room.',
      brand: 'Morrow & Finch',
      model: 'MF-900',
      serialNumber: 'MF9-20481',
      purchaseDate: '2022-03-18',
      purchasePrice: 899,
      condition: 'good' as const,
      status: 'in-use' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-fridge',
      name: 'Kitchen refrigerator',
      category: 'Appliances' as const,
      description: 'Counter-depth refrigerator with bottom freezer.',
      brand: 'Northstar',
      model: 'NS-440B',
      serialNumber: 'NS44-77102',
      purchaseDate: '2023-08-06',
      purchasePrice: 1649,
      condition: 'excellent' as const,
      status: 'in-use' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-dishwasher',
      name: 'Dishwasher',
      category: 'Appliances' as const,
      description: 'Integrated dishwasher, installed by previous owner.',
      brand: 'Alder',
      model: 'ADW-620',
      serialNumber: 'AL62-89111',
      purchaseDate: '2020-11-12',
      purchasePrice: 720,
      condition: 'fair' as const,
      status: 'needs-repair' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-laptop',
      name: 'Household laptop',
      category: 'Electronics' as const,
      description: 'Shared computer for household admin and bills.',
      brand: 'Juniper',
      model: 'J14 Air',
      serialNumber: 'JN14-31095',
      purchaseDate: '2025-02-02',
      purchasePrice: 1249,
      condition: 'excellent' as const,
      status: 'in-use' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-sofa',
      name: 'Living room sofa',
      category: 'Furniture' as const,
      description: 'Three-seat fabric sofa in slate blue.',
      brand: 'Cedar House',
      model: 'Rowan 3S',
      serialNumber: '',
      purchaseDate: '2021-06-22',
      purchasePrice: 2190,
      condition: 'good' as const,
      status: 'in-use' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-heat-pump',
      name: 'Air-source heat pump',
      category: 'Home systems' as const,
      description: 'Outdoor unit and indoor controller serving the home.',
      brand: 'Westhaven',
      model: 'WH-8K',
      serialNumber: 'WH8-59013',
      purchaseDate: '2023-10-04',
      purchasePrice: 7680,
      condition: 'good' as const,
      status: 'in-use' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    },
    {
      id: 'asset-mower',
      name: 'Cordless lawn mower',
      category: 'Outdoor' as const,
      description: 'Battery mower with a 46 cm cutting deck.',
      brand: 'Fieldwell',
      model: 'FW-46',
      serialNumber: 'FW46-18701',
      purchaseDate: '2022-04-15',
      purchasePrice: 560,
      condition: 'fair' as const,
      status: 'needs-repair' as const,
      archivedAt: null,
      createdAt: stamp,
      updatedAt: stamp
    }
  ];

  return {
    version: 2,
    assets,
    warranties: [
      {
        id: 'warranty-washer',
        assetId: 'asset-washer',
        startDate: '2022-03-18',
        expiryDate: addDays(today, 16),
        provider: 'Morrow & Finch Care',
        notes: 'Keep proof of purchase with appliance paperwork.'
      },
      {
        id: 'warranty-fridge',
        assetId: 'asset-fridge',
        startDate: '2023-08-06',
        expiryDate: addDays(today, 74),
        provider: 'Northstar Home',
        notes: 'Compressor coverage may extend beyond the general warranty.'
      },
      {
        id: 'warranty-laptop',
        assetId: 'asset-laptop',
        startDate: '2025-02-02',
        expiryDate: addDays(today, 9),
        provider: 'Juniper Standard',
        notes: 'Check the support portal before arranging a repair.'
      },
      {
        id: 'warranty-heat-pump',
        assetId: 'asset-heat-pump',
        startDate: '2023-10-04',
        expiryDate: '2028-10-04',
        provider: 'Westhaven Installers',
        notes: 'Annual servicing required to keep cover valid.'
      }
    ],
    maintenanceTasks: [
      {
        id: 'task-washer-clean',
        assetId: 'asset-washer',
        title: 'Clean washer filter',
        description: 'Clear lint and check the drain filter.',
        dueDate: addDays(today, 4),
        frequency: 'monthly',
        scheduleAnchorDate: addDays(today, 4),
        priority: 'medium',
        completed: false,
        occurrences: [],
        createdAt: stamp
      },
      {
        id: 'task-heat-pump',
        assetId: 'asset-heat-pump',
        title: 'Heat pump annual service',
        description: 'Book a qualified technician and retain the service report.',
        dueDate: addDays(today, 18),
        frequency: 'yearly',
        scheduleAnchorDate: addDays(today, -347),
        priority: 'high',
        completed: false,
        occurrences: [
          {
            id: 'occurrence-heat-pump-service',
            scheduledDate: addDays(today, -347),
            completedDate: addDays(today, -345),
            notes: 'Service report retained.',
            cost: 185
          }
        ],
        createdAt: stamp
      },
      {
        id: 'task-fridge-coils',
        assetId: 'asset-fridge',
        title: 'Vacuum refrigerator coils',
        description: 'Pull the unit forward carefully and clear dust from the rear coils.',
        dueDate: addDays(today, -5),
        frequency: 'quarterly',
        scheduleAnchorDate: addDays(today, -5),
        priority: 'low',
        completed: false,
        occurrences: [],
        createdAt: stamp
      },
      {
        id: 'task-dishwasher',
        assetId: 'asset-dishwasher',
        title: 'Descale dishwasher',
        description: 'Run a cleaning cycle and inspect the spray arms.',
        dueDate: addDays(today, 11),
        frequency: 'quarterly',
        scheduleAnchorDate: addDays(today, 11),
        priority: 'medium',
        completed: false,
        occurrences: [],
        createdAt: stamp
      },
      {
        id: 'task-mower',
        assetId: 'asset-mower',
        title: 'Sharpen mower blade',
        description: 'Remove the blade and sharpen before the next season.',
        dueDate: addDays(today, 36),
        frequency: 'yearly',
        scheduleAnchorDate: addDays(today, 36),
        priority: 'low',
        completed: false,
        occurrences: [],
        createdAt: stamp
      }
    ],
    activities: [
      {
        id: 'activity-dishwasher-repair',
        assetId: 'asset-dishwasher',
        type: 'repair',
        date: addDays(today, -18),
        description: 'Replaced lower door seal',
        cost: 142.5,
        createdAt: stamp
      },
      {
        id: 'activity-heat-pump-check',
        assetId: 'asset-heat-pump',
        type: 'maintenance',
        date: addDays(today, -345),
        description: 'Annual service and refrigerant check',
        cost: 185,
        maintenanceTaskId: 'task-heat-pump',
        createdAt: stamp
      },
      {
        id: 'activity-washer-repair',
        assetId: 'asset-washer',
        type: 'repair',
        date: addDays(today, -82),
        description: 'Replaced inlet hose',
        cost: 38.75,
        createdAt: stamp
      },
      {
        id: 'activity-fridge-maintenance',
        assetId: 'asset-fridge',
        type: 'maintenance',
        date: addDays(today, -101),
        description: 'Replaced water filter',
        cost: 29,
        createdAt: stamp
      }
    ]
  };
}
