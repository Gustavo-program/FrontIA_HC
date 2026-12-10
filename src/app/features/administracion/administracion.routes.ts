import { Routes } from '@angular/router';
import { roleGuard } from '../../core/guards/role.guard';

export const ADMINISTRACION_ROUTES: Routes = [
  {
    path: '',
    redirectTo: 'citas-pendientes',
    pathMatch: 'full'
  },
  {
    path: 'citas-pendientes',
    canActivate: [roleGuard('ADMIN', 'ADMISION')],
    loadComponent: () => import('./pages/citas-pendientes/citas-pendientes').then(m => m.CitasPendientes)
  },
  {
    path: 'usuarios',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/usuarios-gestion/usuarios-gestion').then(m => m.UsuariosGestion)
  },
  {
    path: 'doctores',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/doctores-gestion/doctores-gestion').then(m => m.DoctoresGestion)
  },
  {
    path: 'personal',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/personal-gestion/personal-gestion').then(m => m.PersonalGestion)
  },
  {
    path: 'catalogos',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/catalogos-gestion/catalogos-gestion').then(m => m.CatalogosGestion)
  },
  {
    path: 'parametros',
    canActivate: [roleGuard('ADMIN')],
    loadComponent: () => import('./pages/parametros-gestion/parametros-gestion').then(m => m.ParametrosGestion)
  }
];
