import { Component, ChangeDetectionStrategy } from '@angular/core';

import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { RoleName } from '../../../core/models/auth.model';

@Component({
  selector: 'app-change-password',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `
    <div class="container">
      <div class="card">
        <h2>Cambiar Contraseña</h2>
        @if (mustChangePassword) {
          <div class="warning">
            Debes cambiar tu contraseña antes de continuar usando la aplicación.
          </div>
        }
    
        <form [formGroup]="passwordForm" (ngSubmit)="onSubmit()">
          <div class="form-group">
            <label for="oldPassword">Contraseña Actual</label>
            <input
              type="password"
              id="oldPassword"
              formControlName="oldPassword"
              class="form-control">
            @if (passwordForm.get('oldPassword')?.invalid && passwordForm.get('oldPassword')?.touched) {
              <div class="error">
                Contraseña actual requerida
              </div>
            }
          </div>
    
          <div class="form-group">
            <label for="newPassword">Nueva Contraseña</label>
            <input
              type="password"
              id="newPassword"
              formControlName="newPassword"
              class="form-control"
              placeholder="Mínimo 8 caracteres">
            <small class="form-text">{{ passwordHelp }}</small>
            @if (passwordForm.get('newPassword')?.invalid && passwordForm.get('newPassword')?.touched) {
              <div class="error">
                {{ passwordHelp }}
              </div>
            }
          </div>
    
          <div class="form-group">
            <label for="confirmPassword">Confirmar Nueva Contraseña</label>
            <input
              type="password"
              id="confirmPassword"
              formControlName="confirmPassword"
              class="form-control">
            @if (passwordForm.hasError('passwordMismatch') && passwordForm.get('confirmPassword')?.touched) {
              <div class="error">
                Las contraseñas no coinciden
              </div>
            }
          </div>
    
          @if (errorMessage) {
            <div class="error">
              {{ errorMessage }}
            </div>
          }
    
          @if (successMessage) {
            <div class="success">
              {{ successMessage }}
            </div>
          }
    
          <div class="actions">
            @if (!mustChangePassword) {
              <button type="button" class="btn-secondary" (click)="cancelar()">
              Cancelar
              </button>
            }
            <button
              type="submit"
              class="btn-primary"
              [disabled]="passwordForm.invalid || isLoading">
              {{ isLoading ? 'Guardando...' : 'Cambiar Contraseña' }}
            </button>
          </div>
        </form>
      </div>
    </div>
    `,
  changeDetection: ChangeDetectionStrategy.Eager,
  styles: [`
    .container {
      max-width: 500px;
      margin: 40px auto;
      padding: 20px;
    }

    .card {
      background: var(--bg-card);
      padding: 40px;
      border-radius: 8px;
      box-shadow: 0 10px 40px rgba(0, 0, 0, 0.3);
      border: 1px solid var(--border-color);
    }

    h2 {
      margin-bottom: 30px;
      color: var(--text-primary);
    }

    .form-group {
      margin-bottom: 20px;
    }

    label {
      display: block;
      margin-bottom: 5px;
      color: var(--text-secondary);
      font-weight: 500;
    }

    .form-control {
      width: 100%;
      padding: 10px;
      border: 1px solid var(--border-color);
      border-radius: 4px;
      font-size: 14px;
      box-sizing: border-box;
      background: var(--bg-secondary);
      color: var(--text-primary);
    }

    .form-control::placeholder {
      color: var(--text-muted);
    }

    .form-control:focus {
      outline: none;
      border-color: var(--primary-light);
      box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.1);
    }

    .error {
      color: var(--danger);
      font-size: 12px;
      margin-top: 5px;
    }

    .form-text {
      display: block;
      margin-top: 6px;
      color: var(--text-muted);
      font-size: 12px;
    }

    .warning {
      color: var(--warning);
      padding: 12px;
      background: rgba(245, 158, 11, 0.1);
      border: 1px solid var(--warning);
      border-radius: 8px;
      margin-bottom: 20px;
      font-size: 14px;
    }

    .success {
      color: var(--success);
      padding: 10px;
      background: rgba(16, 185, 129, 0.1);
      border: 1px solid var(--success);
      border-radius: 4px;
      margin-bottom: 15px;
    }

    .actions {
      display: flex;
      gap: 10px;
      justify-content: flex-end;
      margin-top: 30px;
    }

    .btn-primary, .btn-secondary {
      padding: 10px 20px;
      border: none;
      border-radius: 4px;
      cursor: pointer;
    }

    .btn-primary {
      background: var(--primary-light);
      color: white;
    }

    .btn-secondary {
      background: var(--secondary);
      color: white;
    }

    .btn-primary:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
  `]
})
export class ChangePasswordComponent {
  passwordForm: FormGroup;
  readonly passwordHelp = 'La contraseña debe tener mínimo 8 caracteres, una mayúscula, una minúscula, un número y un carácter especial.';
  private readonly passwordPattern = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@#$%^&+=!*()_\-{}\[\]:;"'<>,.?/|\\]).{8,}$/;
  errorMessage = '';
  successMessage = '';
  isLoading = false;
  mustChangePassword = false;

  constructor(
    private fb: FormBuilder,
    private authService: AuthService,
    private router: Router
  ) {
    this.mustChangePassword = this.authService.mustChangePassword();
    this.passwordForm = this.fb.group({
      oldPassword: ['', [Validators.required]],
      newPassword: ['', [Validators.required, Validators.pattern(this.passwordPattern)]],
      confirmPassword: ['', [Validators.required]]
    }, { validators: this.passwordMatchValidator });
  }

  passwordMatchValidator(form: FormGroup) {
    const newPassword = form.get('newPassword')?.value;
    const confirmPassword = form.get('confirmPassword')?.value;
    return newPassword === confirmPassword ? null : { passwordMismatch: true };
  }

  onSubmit(): void {
    if (this.passwordForm.invalid) {
      this.passwordForm.markAllAsTouched();
      return;
    }

    this.isLoading = true;
    this.errorMessage = '';
    this.successMessage = '';

    const { oldPassword, newPassword } = this.passwordForm.value;

    this.authService.changePassword({ oldPassword, newPassword }).subscribe({
      next: () => {
        this.successMessage = 'Contraseña actualizada correctamente';
        this.passwordForm.reset();
        this.mustChangePassword = false;
        this.isLoading = false;
        this.authService.logout();
        this.router.navigate(['/login']);
      },
      error: (error) => {
        this.errorMessage = 'Error al cambiar contraseña';
        this.isLoading = false;
      }
    });
  }

  cancelar(): void {
    const esLiderSinUsuario = !this.authService.hasRole(RoleName.USER);
    const destino = this.authService.hasRole(RoleName.ESPERANZA) && esLiderSinUsuario
      ? '/esperanza-santiago'
      : this.authService.isMatrimonio() && esLiderSinUsuario
      ? '/matrimonio'
      : this.authService.isBautismo() && esLiderSinUsuario
      ? '/plan-vida-abundante/bautismos'
      : this.authService.hasRole(RoleName.DISCIPULADOR) && esLiderSinUsuario
      ? '/discipulado/lider'
      : this.authService.isMentor() && esLiderSinUsuario ? '/encuentro-poder/mentor' : '/consolidados';
    this.router.navigate([destino]);
  }
}
