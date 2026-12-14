import { Routes } from '@angular/router';
import { ActivityComponent } from './features/activity/activity.component';
import { AssetsComponent } from './features/assets/assets.component';
import { DashboardComponent } from './features/dashboard/dashboard.component';
import { MaintenanceComponent } from './features/maintenance/maintenance.component';
import { WarrantiesComponent } from './features/warranties/warranties.component';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'overview' },
  { path: 'overview', component: DashboardComponent, title: 'Overview · Homebase' },
  { path: 'assets', component: AssetsComponent, title: 'Assets · Homebase' },
  { path: 'maintenance', component: MaintenanceComponent, title: 'Maintenance · Homebase' },
  { path: 'warranties', component: WarrantiesComponent, title: 'Warranties · Homebase' },
  { path: 'activity', component: ActivityComponent, title: 'Activity · Homebase' },
  { path: '**', redirectTo: 'overview' }
];
