import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { JwtResponse } from '../../../core/models/auth.model';
import { AuthService } from '../../../core/services/auth.service';
import { NavbarComponent } from './navbar.component';

describe('NavbarComponent', () => {
  let fixture: ComponentFixture<NavbarComponent>;
  let currentUser: BehaviorSubject<JwtResponse | null>;

  beforeEach(async () => {
    currentUser = new BehaviorSubject<JwtResponse | null>(null);
    const authService = jasmine.createSpyObj<AuthService>('AuthService', ['logout'], {
      currentUser$: currentUser.asObservable(),
    });

    await TestBed.configureTestingModule({
      imports: [NavbarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthService, useValue: authService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(NavbarComponent);
  });

  it('mantiene el acceso independiente a Esperanza Santiago', () => {
    currentUser.next(userWithRole('ROLE_ESPERANZA'));
    fixture.detectChanges();
    const menu = fixture.nativeElement.querySelector('.nav-menu');
    expect(menu.querySelector('a[href="/esperanza-santiago"]')).not.toBeNull();
    expect(menu.textContent).not.toContain('Consolidación');
    expect(menu.textContent).toContain('Cambiar Contraseña');
    expect(fixture.nativeElement.querySelector('.nav-brand a').getAttribute('href')).toBe('/esperanza-santiago');
  });

  it('oculta Plan de Vida Abundante a un administrador comun', () => {
    currentUser.next(userWithRole('ROLE_ADMIN'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('Plan de Vida Abundante');
  });

  it('agrupa todos los accesos de Plan de Vida Abundante en sus tres etapas', () => {
    currentUser.next(userWithRole('ROLE_SUPER_ADMIN'));
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Plan de Vida Abundante');
    const secciones = fixture.nativeElement.querySelectorAll('#submenu-encuentro > .nav-submenu-section');
    expect(secciones.length).toBe(3);
    expect(secciones[0].querySelector('.nav-submenu-title').textContent).toContain('1 Bienvenida');
    expect(secciones[0].querySelector('a').getAttribute('href')).toBe('/plan-vida-abundante/bienvenida');
    expect(secciones[0].querySelectorAll('a').length).toBe(3);
    expect(secciones[0].querySelectorAll('a')[1].getAttribute('href')).toBe('/plan-vida-abundante/bautismos');
    expect(secciones[0].querySelectorAll('a')[2].getAttribute('href')).toBe('/plan-vida-abundante/bautismos/reportes');
    expect(secciones[1].querySelector('.nav-submenu-title').textContent).toContain('2 Encuentro de Poder');
    expect(secciones[1].querySelectorAll('a').length).toBe(4);
    expect(secciones[2].querySelector('.nav-submenu-title').textContent).toContain('3 Discipulado');
    expect(secciones[2].querySelectorAll('a').length).toBe(2);
    const matrimonio = fixture.nativeElement.querySelector('#submenu-matrimonio');
    expect(matrimonio.querySelectorAll('a').length).toBe(2);
    expect(matrimonio.querySelectorAll('a')[0].getAttribute('href')).toBe('/matrimonio');
    expect(matrimonio.querySelectorAll('a')[1].getAttribute('href')).toBe('/matrimonio/reportes');
    expect(fixture.nativeElement.textContent).toContain('Dashboard');
    expect(fixture.nativeElement.textContent).toContain('Dashboard de resultados');
    expect(fixture.nativeElement.textContent).toContain('Portal de mentoría');
    expect(fixture.nativeElement.textContent).toContain('Tomar asistencia');
    expect(fixture.nativeElement.textContent).toContain('Panel de Discipulado');
    expect(fixture.nativeElement.textContent).toContain('Portal de Discipulado');
    expect(fixture.nativeElement.textContent).toContain('Panel de Bautismos');
    expect(fixture.nativeElement.textContent).toContain('Reportes de Bautismos');
  });

  it('mantiene accesibles el inicio y el cierre de sesión en el menú móvil', () => {
    currentUser.next(userWithRole('ROLE_SUPER_ADMIN'));
    fixture.detectChanges();
    const brand = fixture.nativeElement.querySelector('.nav-brand a') as HTMLAnchorElement;
    const userToggle = fixture.nativeElement.querySelector('.dropdown-toggle') as HTMLButtonElement;

    expect(brand.getAttribute('aria-label')).toContain('Ir al inicio');
    userToggle.click();
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.logout').tagName).toBe('BUTTON');
  });

  it('abre el panel principal completo desde el control del menú móvil', () => {
    currentUser.next(userWithRole('ROLE_SUPER_ADMIN'));
    fixture.detectChanges();
    const toggle = fixture.nativeElement.querySelector('.mobile-menu-toggle') as HTMLButtonElement;
    const menu = fixture.nativeElement.querySelector('#main-navigation') as HTMLElement;

    expect(toggle.getAttribute('aria-controls')).toBe('main-navigation');
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    expect(menu.classList).not.toContain('mobile-open');

    toggle.click();
    fixture.detectChanges();

    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(menu.classList).toContain('mobile-open');
  });

  it('muestra al mentor independiente sus opciones de mentoría y cambio de contraseña', () => {
    currentUser.next(userWithRole('ROLE_MENTOR'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Mis participantes');
    expect(text).toContain('Tomar asistencia');
    expect(text).toContain('Cambiar Contraseña');
    expect(text).not.toContain('Consolidación');
    expect(text).not.toContain('Cafe con Jesus');
    expect(text).not.toContain('Dashboard');
    expect(text).not.toContain('Usuarios');
  });

  it('muestra módulos USER y mentoría a un usuario mentor combinado', () => {
    currentUser.next(userWithRoles('ROLE_USER', 'ROLE_MENTOR'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Consolidación');
    expect(text).toContain('Cafe con Jesus');
    expect(text).toContain('Portal de mentoría');
    expect(text).toContain('Tomar asistencia');
    expect(text).not.toContain('Panel de Encuentro');
    expect(text).not.toContain('Dashboard de resultados');
    expect(text).not.toContain('Bienvenida');
  });

  it('muestra solo el portal correspondiente a un DISCIPULADOR independiente', () => {
    currentUser.next(userWithRole('ROLE_DISCIPULADOR'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Mis participantes de Discipulado');
    expect(text).toContain('Cambiar Contraseña');
    expect(text).not.toContain('Consolidación');
    expect(text).not.toContain('Cafe con Jesus');
    expect(text).not.toContain('Tomar asistencia');
    expect(text).not.toContain('Panel de Discipulado');
    expect(fixture.nativeElement.querySelector('.nav-brand a').getAttribute('href')).toBe('/discipulado/lider');
  });

  it('muestra solo Bautismos y cambio de contraseña al perfil independiente', () => {
    currentUser.next(userWithRole('ROLE_BAUTISMO'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Panel de Bautismos');
    expect(text).toContain('Reportes de Bautismos');
    expect(text).toContain('Cambiar Contraseña');
    expect(text).not.toContain('Consolidación');
    expect(text).not.toContain('Cafe con Jesus');
    expect(text).not.toContain('Bienvenida');
    expect(text).not.toContain('Encuentro');
    expect(text).not.toContain('Discipulado');
    expect(fixture.nativeElement.querySelector('.nav-brand a').getAttribute('href'))
      .toBe('/plan-vida-abundante/bautismos');
  });

  it('muestra solo Matrimonios y cambio de contraseña al perfil independiente', () => {
    currentUser.next(userWithRole('ROLE_MATRIMONIO'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Panel de Matrimonios');
    expect(text).toContain('Reportes de Matrimonios');
    expect(text).toContain('Cambiar Contraseña');
    expect(text).not.toContain('Consolidación');
    expect(text).not.toContain('Cafe con Jesus');
    expect(text).not.toContain('Plan de Vida Abundante');
    expect(fixture.nativeElement.querySelector('.nav-brand a').getAttribute('href')).toBe('/matrimonio');
  });

  it('muestra Matrimonios como grupo superior a un usuario combinado', () => {
    currentUser.next(userWithRoles('ROLE_USER', 'ROLE_MATRIMONIO'));
    fixture.detectChanges();

    const text = fixture.nativeElement.querySelector('.nav-menu').textContent;
    expect(text).toContain('Consolidación');
    expect(text).toContain('Cafe con Jesus');
    expect(text).toContain('Matrimonios');
    expect(fixture.nativeElement.querySelector('#submenu-matrimonio')).not.toBeNull();
    expect(text).not.toContain('Plan de Vida Abundante');
  });

  it('cierra el grupo desplegado con un segundo clic, clic exterior o Escape', () => {
    currentUser.next(userWithRole('ROLE_USER'));
    fixture.detectChanges();
    const toggle = fixture.nativeElement.querySelector('.nav-group-toggle') as HTMLButtonElement;

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('true');

    toggle.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    toggle.click();
    document.dispatchEvent(new MouseEvent('click'));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    toggle.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  function userWithRole(role: string): JwtResponse {
    return userWithRoles(role);
  }

  function userWithRoles(...roles: string[]): JwtResponse {
    return {
      token: 'token',
      username: 'usuario',
      email: 'usuario@example.com',
      roles: roles.map((name, index) => ({ id: index + 1, name })),
      mustChangePassword: false,
    };
  }
});
