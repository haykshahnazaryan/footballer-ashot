import type { Routes } from '@angular/router';
import { playGuard } from './core/guards/play.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', loadComponent: () => import('./features/home/home').then((m) => m.Home) },
  { path: 'career', loadComponent: () => import('./features/career/career').then((m) => m.CareerPage) },
  { path: 'map', loadComponent: () => import('./features/world-map/world-map').then((m) => m.WorldMap) },
  { path: 'training', loadComponent: () => import('./features/training/training').then((m) => m.TrainingPage) },
  { path: 'tournaments', loadComponent: () => import('./features/tournaments/tournaments').then((m) => m.TournamentsPage) },
  { path: 'hero', loadComponent: () => import('./features/wardrobe/wardrobe').then((m) => m.WardrobePage) },
  { path: 'achievements', loadComponent: () => import('./features/achievements/achievements').then((m) => m.AchievementsPage) },
  { path: 'settings', loadComponent: () => import('./features/settings/settings').then((m) => m.SettingsPage) },
  { path: 'parents', loadComponent: () => import('./features/parent-dashboard/parent-dashboard').then((m) => m.ParentDashboard) },
  { path: 'play/:kind/:id', canActivate: [playGuard], loadComponent: () => import('./features/gameplay/play').then((m) => m.PlayPage) },
  { path: '**', redirectTo: '' },
];
