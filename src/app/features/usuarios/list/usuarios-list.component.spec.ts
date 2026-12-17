import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AuthService } from '../../../core/services/auth.service';
import { ConsolidadoService } from '../../../core/services/consolidado.service';
import { NotificationService } from '../../../core/services/notification.service';
import { UsuariosListComponent } from './usuarios-list.component';
import { RoleName, User } from '../../../core/models/auth.model';

describe('UsuariosListComponent permisos', () => {
  let fixture: ComponentFixture<UsuariosListComponent>;
  let auth: jasmine.SpyObj<AuthService>;
  let notification: jasmine.SpyObj<NotificationService>;

  beforeEach(async () => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', [
      'isAdmin', 'isSuperAdmin', 'getAllUsers', 'updateRoles', 'changeUserPassword', 'deleteUser',
    ]);
    auth.isAdmin.and.returnValue(true);
    auth.isSuperAdmin.and.returnValue(false);
    auth.getAllUsers.and.returnValue(of([{
      id: 1,
      username: 'usuario',
      email: 'usuario@example.com',
      enabled: true,
      roles: [{ id: 1, name: 'ROLE_USER' }, { id: 2, name: 'ROLE_ADMIN' }],
    }]));
    const consolidado = jasmine.createSpyObj<ConsolidadoService>('ConsolidadoService', ['obtenerTodos']);
    consolidado.obtenerTodos.and.returnValue(of([]));
    notification = jasmine.createSpyObj<NotificationService>('NotificationService', ['success', 'warning', 'error']);

    await TestBed.configureTestingModule({
      imports: [UsuariosListComponent],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: ConsolidadoService, useValue: consolidado },
        { provide: NotificationService, useValue: notification },
        { provide: Router, useValue: jasmine.createSpyObj<Router>('Router', ['navigate']) },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(UsuariosListComponent);
    fixture.detectChanges();
  });

  it('permite que un ADMIN edite y guarde el conjunto completo de roles', () => {
    expect(fixture.nativeElement.querySelector('.action-buttons')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.role-editor')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('.persisted-roles').textContent).toContain('ADMIN');

    const user = fixture.componentInstance.usuarios[0];
    fixture.componentInstance.toggleUserRole(user, RoleName.MENTOR, { target: { checked: true } } as unknown as Event);
    const updated: User = {
      ...user,
      roles: [
        { id: 1, name: RoleName.USER }, { id: 2, name: RoleName.ADMIN },
        { id: 3, name: RoleName.MENTOR },
      ],
    };
    auth.updateRoles.and.returnValue(of(updated));

    fixture.componentInstance.guardarRoles(user);

    expect(auth.updateRoles).toHaveBeenCalledOnceWith('usuario', [
      RoleName.USER, RoleName.ADMIN, RoleName.MENTOR,
    ]);
  });

  it('trata el perfil Discipulador como protegido', () => {
    const user: User = {
      id: 8,
      username: 'discipulador',
      email: 'discipulador@example.com',
      enabled: true,
      roles: [{ id: 9, name: RoleName.DISCIPULADOR }],
    };

    expect(fixture.componentInstance.tienePerfilProtegido(user)).toBeTrue();
    expect(fixture.componentInstance.tieneRolDiscipulador(user)).toBeTrue();
  });

  it('trata el perfil Bautismos como protegido', () => {
    const user: User = {
      id: 10,
      username: 'bautismo',
      email: 'bautismo@example.com',
      enabled: true,
      roles: [{ id: 11, name: RoleName.BAUTISMO }],
    };

    expect(fixture.componentInstance.tienePerfilProtegido(user)).toBeTrue();
    expect(fixture.componentInstance.tieneRolBautismo(user)).toBeTrue();
  });

  it('reserva la gestión del perfil Matrimonios al superadministrador', () => {
    const user: User = {
      id: 12,
      username: 'matrimonio',
      email: 'matrimonio@example.com',
      enabled: true,
      roles: [{ id: 13, name: RoleName.MATRIMONIO }],
    };

    expect(fixture.componentInstance.tieneRolMatrimonio(user)).toBeTrue();
    expect(fixture.componentInstance.tieneRolAsignacionProtegido(user)).toBeTrue();
    expect(fixture.componentInstance.tienePerfilProtegido(user)).toBeTrue();
    expect(fixture.componentInstance.roleOptions.map(role => role.name)).not.toContain(RoleName.MATRIMONIO);

    fixture.componentInstance.guardarRoles(user);

    expect(auth.updateRoles).not.toHaveBeenCalled();
  });

  it('muestra un mensaje seguro al fallar la desactivación', () => {
    auth.deleteUser.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: '{"message":"No puedes desactivar tu propia cuenta"}',
    })));

    fixture.componentInstance.eliminarUsuario('usuario');
    fixture.componentInstance.confirmarAccion();

    expect(fixture.componentInstance.modalError).toContain('conflicto');
  });

  it('explica un timeout del servidor al desactivar', () => {
    auth.deleteUser.and.returnValue(throwError(() => new HttpErrorResponse({ status: 504 })));

    fixture.componentInstance.eliminarUsuario('usuario');
    fixture.componentInstance.confirmarAccion();

    expect(fixture.componentInstance.modalError).toBe(
      'El servidor tardó demasiado en responder. Intenta nuevamente.',
    );
  });
});
