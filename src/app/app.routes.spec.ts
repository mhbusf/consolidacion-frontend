import { routes } from './app.routes';

describe('rutas de Encuentro de Poder', () => {
  it('reserva dashboard, reportes, graduación y crear ciclo al superadministrador', () => {
    const privateRoutes = routes.filter(route =>
      route.path === 'encuentro-poder' || route.path === 'encuentro-poder/ciclos/nuevo'
      || route.path === 'encuentro-poder/reportes' || route.path === 'encuentro-poder/graduacion');

    expect(privateRoutes.length).toBe(4);
    expect(privateRoutes.every(route => route.data?.['roles']?.includes('ROLE_SUPER_ADMIN'))).toBeTrue();
  });

  it('mantiene la creación de usuarios disponible para administradores', () => {
    const route = routes.find(candidate => candidate.path === 'usuarios/crear');

    expect(route?.data?.['roles']).toEqual(['ROLE_ADMIN']);
  });

  it('permite las rutas lazy de mentor a MENTOR y SUPER_ADMIN', () => {
    const mentorRoutes = routes.filter(route => route.path?.startsWith('encuentro-poder/mentor'));

    expect(mentorRoutes.length).toBe(3);
    expect(mentorRoutes.map(route => route.data?.['roles'])).toEqual([
      ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'],
      ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'],
      ['ROLE_MENTOR', 'ROLE_SUPER_ADMIN'],
    ]);
    expect(mentorRoutes.every(route => typeof route.loadComponent === 'function')).toBeTrue();
    expect(mentorRoutes[1].path).toBe('encuentro-poder/mentor/asistencia');
    expect(mentorRoutes[2].path).toBe('encuentro-poder/mentor/:inscripcionId');
  });

  it('no abre los módulos USER a un mentor independiente', () => {
    const userRoutes = routes.filter(route => [
      'consolidados', 'consolidados/nuevo', 'consolidados/:id',
      'cafe-con-jesus', 'cafe-con-jesus/nuevo',
    ].includes(route.path ?? ''));

    expect(userRoutes.length).toBe(5);
    expect(userRoutes.every(route => route.data?.['roles']?.includes('ROLE_USER'))).toBeTrue();
  });

  it('mantiene publicas las rutas de inscripcion y asistencia', () => {
    const publicRoutes = routes.filter(route =>
      route.path === 'inscripcion-encuentro/:token' || route.path === 'asistencia-encuentro/:token');

    expect(publicRoutes.length).toBe(2);
    expect(publicRoutes.every(route => !route.canActivate)).toBeTrue();
  });

  it('expone Bienvenida como ruta pública y reserva su panel a SUPER_ADMIN', () => {
    const publicRoute = routes.find(route => route.path === 'bienvenida/:token');
    const adminRoute = routes.find(route => route.path === 'plan-vida-abundante/bienvenida');

    expect(publicRoute?.canActivate).toBeUndefined();
    expect(typeof publicRoute?.loadComponent).toBe('function');
    expect(adminRoute?.data?.['roles']).toEqual(['ROLE_SUPER_ADMIN']);
    expect(adminRoute?.canActivate?.length).toBe(1);
    expect(typeof adminRoute?.loadComponent).toBe('function');
  });

  it('expone Bautismos como ruta pública y reserva su gestión a BAUTISMO', () => {
    const publicRoute = routes.find(route => route.path === 'bautismo/:token');
    const adminRoute = routes.find(route => route.path === 'plan-vida-abundante/bautismos');
    const reportesRoute = routes.find(route => route.path === 'plan-vida-abundante/bautismos/reportes');

    expect(publicRoute?.canActivate).toBeUndefined();
    expect(typeof publicRoute?.loadComponent).toBe('function');
    expect(adminRoute?.data?.['roles']).toEqual(['ROLE_BAUTISMO']);
    expect(adminRoute?.canActivate?.length).toBe(1);
    expect(reportesRoute?.data?.['roles']).toEqual(['ROLE_BAUTISMO']);
    expect(reportesRoute?.canActivate?.length).toBe(1);
    expect(typeof reportesRoute?.loadComponent).toBe('function');
  });

  it('configura rutas públicas, administrativas y de líder para Discipulado', () => {
    const inscripcion = routes.find(route => route.path === 'inscripcion-discipulado/:token');
    const asistencia = routes.find(route => route.path === 'asistencia-discipulado/:token');
    const admin = routes.find(route => route.path === 'plan-vida-abundante/discipulado');
    const lider = routes.filter(route => route.path?.startsWith('discipulado/lider'));

    expect(inscripcion?.canActivate).toBeUndefined();
    expect(asistencia?.canActivate).toBeUndefined();
    expect(admin?.data?.['roles']).toEqual(['ROLE_SUPER_ADMIN']);
    expect(lider.length).toBe(2);
    expect(lider.every(route => route.data?.['roles']?.includes('ROLE_DISCIPULADOR'))).toBeTrue();
    expect(lider.every(route => route.data?.['roles']?.includes('ROLE_SUPER_ADMIN'))).toBeTrue();
  });

  it('configura rutas públicas y privadas de Fundamentos del Matrimonio', () => {
    const inscripcion = routes.find(route => route.path === 'inscripcion-matrimonio/:token');
    const asistencia = routes.find(route => route.path === 'asistencia-matrimonio/:token');
    const privadas = routes.filter(route => route.path?.startsWith('matrimonio'));

    expect(inscripcion?.canActivate).toBeUndefined();
    expect(asistencia?.canActivate).toBeUndefined();
    expect(privadas.map(route => route.path)).toEqual([
      'matrimonio',
      'matrimonio/reportes',
      'matrimonio/ciclos/:id',
    ]);
    expect(privadas.every(route => route.data?.['roles']?.includes('ROLE_MATRIMONIO'))).toBeTrue();
    expect(privadas.every(route => route.canActivate?.length === 1)).toBeTrue();
  });
});
