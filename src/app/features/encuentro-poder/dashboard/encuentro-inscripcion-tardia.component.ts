import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  EncuentroCiclo,
  EncuentroInscripcionTardiaResponse,
} from '../../../core/models/encuentro-poder.model';
import { EncuentroPoderService } from '../../../core/services/encuentro-poder.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

@Component({
  selector: 'app-encuentro-inscripcion-tardia',
  standalone: true,
  imports: [ReactiveFormsModule],
  template: `<div class="backdrop" (click)="cerrar()">
    <article class="modal" role="dialog" aria-modal="true" aria-labelledby="late-enrollment-title" (click)="$event.stopPropagation()">
      <button class="close" type="button" aria-label="Cerrar inscripción tardía" (click)="cerrar()" [disabled]="enviando()">×</button>
      <span class="eyebrow">Corrección administrativa</span>
      <h2 id="late-enrollment-title">Inscripción tardía</h2>
      <p class="muted">{{ ciclo().nombre }}. La persona quedará activa y las clases seleccionadas se registrarán como asistencia manual.</p>

      <form [formGroup]="form" (ngSubmit)="guardar()">
        <div class="fields">
          <label>Nombre y apellido *<input formControlName="nombreCompleto" maxlength="180" autocomplete="name" autofocus></label>
          <label>Teléfono *<input formControlName="telefono" maxlength="30" inputmode="tel" autocomplete="tel" placeholder="56912345678">
            @if (form.controls.telefono.touched && form.controls.telefono.hasError('telefonoChileno11Digitos')) {<small class="field-error">Ingresa 11 dígitos incluyendo 56.</small>}
          </label>
          <label>Comuna<input formControlName="comuna" maxlength="100"></label>
          <label>Invitado por / servidor de GDC<input formControlName="invitadoPor" maxlength="180"></label>
          <label>Tiempo en Catedral<input formControlName="tiempoCatedral" maxlength="100"></label>
        </div>

        <fieldset>
          <legend>Clases asistidas</legend>
          @for (clase of clasesOrdenadas(); track clase.id) {
            <label class="class-option" [class.disabled]="clase.estado === 'PROGRAMADA'">
              <input type="checkbox" [checked]="clasesSeleccionadas().has(clase.id)"
                [disabled]="clase.estado === 'PROGRAMADA' || enviando()"
                (change)="alternarClase(clase.id, $any($event.target).checked)">
              <span><strong>{{ clase.nombre }}</strong><small>{{ clase.fecha }} · {{ clase.estado === 'PROGRAMADA' ? 'Aún no disponible' : 'Registrar presente' }}</small></span>
            </label>
          }
        </fieldset>

        @if (error()) {<p class="error" role="alert">{{ error() }}</p>}
        <div class="actions">
          <button class="secondary" type="button" (click)="cerrar()" [disabled]="enviando()">Cancelar</button>
          <button class="primary" type="submit" [disabled]="form.invalid || enviando()">{{ enviando() ? 'Guardando...' : 'Registrar inscripción' }}</button>
        </div>
      </form>
    </article>
  </div>`,
  styles: [`:host{position:fixed;inset:0;z-index:1000}.backdrop{position:absolute;inset:0;background:#020617b8;display:grid;place-items:center;padding:20px}.modal{position:relative;width:min(720px,100%);max-height:calc(100vh - 40px);overflow:auto;background:var(--bg-card);border:1px solid var(--border-color);border-radius:16px;padding:26px;color:var(--text-primary);box-shadow:0 24px 80px #0008}.close{position:absolute;right:16px;top:14px;border:0;background:transparent;color:var(--text-primary);font-size:28px;cursor:pointer}.eyebrow{color:#7da9ff;font-weight:700}.muted{color:var(--text-secondary)}h2{margin:5px 0 8px}.fields{display:grid;grid-template-columns:1fr 1fr;gap:14px}.fields label{display:grid;gap:6px;font-size:13px;font-weight:700}.fields label:first-child{grid-column:1/-1}input{box-sizing:border-box;width:100%;padding:11px;border:1px solid var(--border-color);border-radius:8px;background:var(--bg-secondary);color:var(--text-primary);font:inherit}.field-error,.error{color:#fca5a5}fieldset{margin:20px 0 0;border:1px solid var(--border-color);border-radius:10px;padding:14px}legend{padding:0 7px;font-weight:700}.class-option{display:flex;align-items:center;gap:10px;padding:9px;border-radius:8px}.class-option:hover{background:var(--bg-secondary)}.class-option input{width:auto}.class-option span{display:grid}.class-option small{color:var(--text-secondary)}.class-option.disabled{opacity:.55}.error{padding:11px;background:#642c35;border-radius:8px}.actions{display:flex;justify-content:flex-end;gap:10px;margin-top:20px}.actions button{border-radius:8px;padding:11px 15px;font-weight:700;cursor:pointer}.actions button:disabled{opacity:.55;cursor:not-allowed}.primary{border:0;background:#3978ee;color:white}.secondary{border:1px solid var(--border-color);background:transparent;color:var(--text-primary)}@media(max-width:600px){.backdrop{padding:10px}.modal{max-height:calc(100vh - 20px);padding:22px 17px}.fields{grid-template-columns:1fr}.fields label:first-child{grid-column:auto}.actions{flex-direction:column-reverse}.actions button{width:100%}}`],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncuentroInscripcionTardiaComponent {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(EncuentroPoderService);
  private readonly destroyRef = inject(DestroyRef);

  readonly ciclo = input.required<EncuentroCiclo>();
  readonly cancelada = output<void>();
  readonly completada = output<EncuentroInscripcionTardiaResponse>();
  readonly enviando = signal(false);
  readonly error = signal('');
  readonly clasesSeleccionadas = signal<ReadonlySet<number>>(new Set());
  readonly clasesOrdenadas = computed(() => [...this.ciclo().clases].sort((a, b) => a.orden - b.orden));
  readonly form = this.fb.nonNullable.group({
    nombreCompleto: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(180)]],
    telefono: ['', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]],
    comuna: ['', Validators.maxLength(100)],
    invitadoPor: ['', Validators.maxLength(180)],
    tiempoCatedral: ['', Validators.maxLength(100)],
  });

  alternarClase(claseId: number, seleccionada: boolean): void {
    this.clasesSeleccionadas.update(actual => {
      const siguiente = new Set(actual);
      if (seleccionada) siguiente.add(claseId); else siguiente.delete(claseId);
      return siguiente;
    });
  }

  cerrar(): void {
    if (!this.enviando()) this.cancelada.emit();
  }

  guardar(): void {
    if (this.form.invalid || this.enviando()) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    this.service.inscribirTardia(this.ciclo().id, {
      ...this.form.getRawValue(),
      claseIdsAsistidas: [...this.clasesSeleccionadas()],
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: resultado => this.completada.emit(resultado),
      error: error => this.error.set(this.mensajeError(error)),
    });
  }

  private mensajeError(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'No fue posible registrar la inscripción tardía.';
    const message = error.error && typeof error.error === 'object' && typeof error.error.message === 'string'
      ? error.error.message
      : null;
    return message ?? 'No fue posible registrar la inscripción tardía.';
  }
}
