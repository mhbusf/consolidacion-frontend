import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';

export const routes: Routes = [
  { path: '', redirectTo: '/login', pathMatch: 'full' },
  
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  
  // ELIMINADO: register (solo admins pueden crear usuarios)
  
  {
    path: 'dashboard',
    loadComponent: () => import('./dashboard/dashboard.component').then(m => m.DashboardComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'consolidados-atrasos',
    loadComponent: () => import('./features/admin/consolidados-atrasos/consolidados-atrasos.component').then(m => m.ConsolidadosAtrasosComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'estadisticas-gdc',
    loadComponent: () => import('./features/admin/estadisticas-gdc/estadisticas-gdc.component').then(m => m.EstadisticasGdcComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'reportes',
    loadComponent: () => import('./features/admin/centro-reportes-consolidacion/centro-reportes-consolidacion.component').then(m => m.CentroReportesConsolidacionComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'reportes/consolidados',
    loadComponent: () => import('./features/admin/reportes-consolidados/reportes-consolidados.component').then(m => m.ReportesConsolidadosComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'reportes/cafe-con-jesus',
    loadComponent: () => import('./features/admin/reportes-cafe-con-jesus/reportes-cafe-con-jesus.component').then(m => m.ReportesCafeConJesusComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },
  
  {
    path: 'consolidados',
    loadComponent: () => import('./features/consolidados/list/consolidados-list.component').then(m => m.ConsolidadosListComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_USER'] }
  },
  
  {
    path: 'consolidados/nuevo',
    loadComponent: () => import('./features/consolidados/create/consolidado-create.component').then(m => m.ConsolidadoCreateComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_USER'] }
  },
  
  {
    path: 'consolidados/:id',
    loadComponent: () => import('./features/consolidados/detail/consolidado-detail.component').then(m => m.ConsolidadoDetailComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_USER'] }
  },
  
  {
    path: 'consolidados/:id/asignar',
    loadComponent: () => import('./features/consolidados/asignar/asignar-consolidado.component').then(m => m.AsignarConsolidadoComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },
  
  {
    path: 'usuarios',
    loadComponent: () => import('./features/usuarios/list/usuarios-list.component').then(m => m.UsuariosListComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },
  
  {
    path: 'usuarios/crear',
    loadComponent: () => import('./features/usuarios/crear/crear-usuario.component').then(m => m.CrearUsuarioComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },
  
  {
    path: 'cafe-con-jesus',
    loadComponent: () => import('./features/cafe-con-jesus/list/cafe-list.component').then(m => m.CafeListComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_USER'] }
  },

  {
    path: 'cafe-con-jesus/nuevo',
    loadComponent: () => import('./features/cafe-con-jesus/create/cafe-create.component').then(m => m.CafeCreateComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_USER'] }
  },

  {
    path: 'cafe-admin',
    loadComponent: () => import('./features/cafe-con-jesus/admin/cafe-admin-dashboard.component').then(m => m.CafeAdminDashboardComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_ADMIN'] }
  },

  {
    path: 'change-password',
    loadComponent: () => import('./features/auth/change-password/change-password.component').then(m => m.ChangePasswordComponent),
    canActivate: [authGuard]
  },

  {
    path: 'inscripcion-encuentro/:token',
    loadComponent: () => import('./features/encuentro-poder/public/encuentro-public.component').then(m => m.EncuentroPublicComponent)
  },

  {
    path: 'asistencia-encuentro/:token',
    loadComponent: () => import('./features/encuentro-poder/public/asistencia-public.component').then(m => m.AsistenciaPublicComponent)
  },

  {
    path: 'bienvenida/:token',
    loadComponent: () => import('./features/bienvenida/public/bienvenida-public.component').then(m => m.BienvenidaPublicComponent)
  },

  {
    path: 'bautismo/:token',
    loadComponent: () => import('./features/bautismo/public/bautismo-public.component').then(m => m.BautismoPublicComponent)
  },

  {
    path: 'inscripcion-discipulado/:token',
    loadComponent: () => import('./features/discipulado/public/discipulado-inscripcion-public.component').then(m => m.DiscipuladoInscripcionPublicComponent)
  },

  {
    path: 'asistencia-discipulado/:token',
    loadComponent: () => import('./features/discipulado/public/discipulado-asistencia-public.component').then(m => m.DiscipuladoAsistenciaPublicComponent)
  },

  {
    path: 'inscripcion-matrimonio/:token',
    loadComponent: () => import('./features/matrimonio/public/matrimonio-registro-public.component').then(m => m.MatrimonioRegistroPublicComponent)
  },

  {
    path: 'asistencia-matrimonio/:token',
    loadComponent: () => import('./features/matrimonio/public/matrimonio-asistencia-public.component').then(m => m.MatrimonioAsistenciaPublicComponent)
  },

  {
    path: 'plan-vida-abundante/bienvenida',
    loadComponent: () => import('./features/bienvenida/admin/bienvenida-admin.component').then(m => m.BienvenidaAdminComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'plan-vida-abundante/bautismos',
    loadComponent: () => import('./features/bautismo/admin/bautismo-admin.component').then(m => m.BautismoAdminComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_BAUTISMO'] }
  },

  {
    path: 'plan-vida-abundante/bautismos/reportes',
    loadComponent: () => import('./features/bautismo/reportes/bautismo-reportes.component').then(m => m.BautismoReportesComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_BAUTISMO'] }
  },

  {
    path: 'encuentro-poder',
    loadComponent: () => import('./features/encuentro-poder/dashboard/encuentro-dashboard.component').then(m => m.EncuentroDashboardComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/ciclos/nuevo',
    loadComponent: () => import('./features/encuentro-poder/ciclos/encuentro-ciclo-create.component').then(m => m.EncuentroCicloCreateComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/reportes',
    loadComponent: () => import('./features/encuentro-poder/reportes/encuentro-reportes.component').then(m => m.EncuentroReportesComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/graduacion',
    loadComponent: () => import('./features/encuentro-poder/graduacion/encuentro-graduacion.component').then(m => m.EncuentroGraduacionComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/mentor',
    loadComponent: () => import('./features/encuentro-poder/mentor/mentor-portal.component').then(m => m.MentorPortalComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/mentor/asistencia',
    loadComponent: () => import('./features/encuentro-poder/mentor/mentor-asistencia.component').then(m => m.MentorAsistenciaComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'encuentro-poder/mentor/:inscripcionId',
    loadComponent: () => import('./features/encuentro-poder/mentor/mentor-participante-detail.component').then(m => m.MentorParticipanteDetailComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'plan-vida-abundante/discipulado',
    loadComponent: () => import('./features/discipulado/admin/discipulado-admin.component').then(m => m.DiscipuladoAdminComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'discipulado/lider',
    loadComponent: () => import('./features/discipulado/lider/discipulado-lider.component').then(m => m.DiscipuladoLiderComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_DISCIPULADOR', 'ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'discipulado/lider/participantes/:inscripcionId',
    loadComponent: () => import('./features/discipulado/lider/discipulado-lider-detalle.component').then(m => m.DiscipuladoLiderDetalleComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_DISCIPULADOR', 'ROLE_SUPER_ADMIN'] }
  },

  {
    path: 'matrimonio',
    loadComponent: () => import('./features/matrimonio/portal/matrimonio-portal.component').then(m => m.MatrimonioPortalComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MATRIMONIO'] }
  },

  {
    path: 'matrimonio/reportes',
    loadComponent: () => import('./features/matrimonio/reportes/matrimonio-reportes.component').then(m => m.MatrimonioReportesComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MATRIMONIO'] }
  },

  {
    path: 'matrimonio/ciclos/:id',
    loadComponent: () => import('./features/matrimonio/detalle/matrimonio-detalle.component').then(m => m.MatrimonioDetalleComponent),
    canActivate: [authGuard],
    data: { roles: ['ROLE_MATRIMONIO'] }
  },

  {
    path: 'esperanza-santiago/inscripcion',
    loadComponent: () => import('./features/esperanza/inscripcion.component').then(m => m.InscripcionComponent)
  },
  {
    path: 'esperanza-santiago', canActivate: [authGuard], data: { roles: ['ROLE_ESPERANZA'] },
    loadComponent: () => import('./features/esperanza/panel.component').then(m => m.PanelComponent)
  },
  { path: '**', redirectTo: '/login' }
];
