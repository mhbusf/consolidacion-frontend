import { FormBuilder } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoginComponent } from './login.component';
import { RoleName } from '../../../core/models/auth.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';

describe('LoginComponent redirection', () => {
  let auth: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  let component: LoginComponent;

  beforeEach(() => {
    auth = jasmine.createSpyObj<AuthService>('AuthService', ['isAuthenticated', 'mustChangePassword', 'isAdmin', 'isMentor', 'isBautismo', 'isMatrimonio', 'hasRole', 'login']);
    router = jasmine.createSpyObj<Router>('Router', ['navigate']);
    auth.mustChangePassword.and.returnValue(false);
    auth.isAdmin.and.returnValue(false);
    auth.isMentor.and.returnValue(false);
    auth.isBautismo.and.returnValue(false);
    auth.isMatrimonio.and.returnValue(false);
    auth.hasRole.and.returnValue(false);
    component = new LoginComponent(
      new FormBuilder(),
      auth,
      router,
      jasmine.createSpyObj<NotificationService>('NotificationService', ['success']),
      new HttpErrorMapperService(),
    );
  });

  it('envía a Consolidación a un usuario que también es mentor', () => {
    auth.isMentor.and.returnValue(true);
    auth.hasRole.withArgs(RoleName.USER).and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/consolidados']);
  });

  it('envía a un mentor a su portal', () => {
    auth.isMentor.and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/encuentro-poder/mentor']);
  });

  it('envía a un discipulador independiente a su portal', () => {
    auth.hasRole.withArgs(RoleName.DISCIPULADOR).and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/discipulado/lider']);
  });

  it('envía un perfil Bautismos a su panel', () => {
    auth.isBautismo.and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/plan-vida-abundante/bautismos']);
  });

  it('prioriza Consolidación para un perfil USER y Bautismos combinado', () => {
    auth.isBautismo.and.returnValue(true);
    auth.hasRole.withArgs(RoleName.USER).and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/consolidados']);
  });

  it('envía un perfil Matrimonios independiente a su panel', () => {
    auth.isMatrimonio.and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/matrimonio']);
  });

  it('prioriza Consolidación para un perfil USER y Matrimonios combinado', () => {
    auth.isMatrimonio.and.returnValue(true);
    auth.hasRole.withArgs(RoleName.USER).and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/consolidados']);
  });

  it('mantiene dashboard como destino de administradores', () => {
    auth.isAdmin.and.returnValue(true);
    auth.isMentor.and.returnValue(true);

    (component as unknown as { redirectUser: () => void }).redirectUser();

    expect(router.navigate).toHaveBeenCalledOnceWith(['/dashboard']);
  });
});
