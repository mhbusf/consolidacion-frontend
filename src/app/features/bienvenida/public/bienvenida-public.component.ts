import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import {
  BienvenidaBautismoOpciones,
  CrearBienvenidaInscripcionRequest,
} from '../../../core/models/bienvenida.model';
import { BienvenidaService } from '../../../core/services/bienvenida.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

const nombreCompletoBautismoValidator: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  if (control.get('bautizado')?.value !== false || control.get('deseaBautizarse')?.value !== true) return null;
  const nombre = String(control.get('nombre')?.value ?? '').trim();
  const apellido = String(control.get('apellido')?.value ?? '').trim();
  return `${nombre} ${apellido}`.length > 180 ? { nombreCompletoBautismo: true } : null;
};

@Component({
  selector: 'app-bienvenida-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bienvenida-public.component.html',
  styleUrl: './bienvenida-public.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BienvenidaPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(BienvenidaService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.group({
    nombre: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]),
    apellido: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(2), Validators.maxLength(100)]),
    telefono: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]),
    invitadoPor: this.fb.nonNullable.control('', [
      Validators.required,
      Validators.maxLength(180),
      Validators.pattern(/\S+\s+\S+/),
    ]),
    tiempoIglesia: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(180)]),
    menosSeisMeses: this.fb.control<boolean | null>(null, Validators.required),
    bautizado: this.fb.control<boolean | null>(null, Validators.required),
    edad: this.fb.nonNullable.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(130)]),
    deseaBautizarse: this.fb.control<boolean | null>({ value: null, disabled: true }, Validators.required),
    bautismoHorarioId: this.fb.control<number | null>({ value: null, disabled: true }, Validators.required),
    bautismoRedId: this.fb.control<number | null>({ value: null, disabled: true }, Validators.required),
  }, { validators: nombreCompletoBautismoValidator });

  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly reunionNombre = signal('');
  readonly fecha = signal('');
  readonly inscripcionesAbiertas = signal<boolean | null>(null);
  readonly bautismo = signal<BienvenidaBautismoOpciones | null>(null);
  readonly confirmacion = signal('');
  readonly avisoCierre = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.form.controls.bautizado.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.actualizarControlesBautismo());
    this.form.controls.deseaBautizarse.valueChanges.pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(() => this.actualizarOpcionesBautismo());
    this.service.reunionPublica(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: reunion => {
        this.reunionNombre.set(reunion.reunionNombre);
        this.fecha.set(reunion.fecha);
        this.inscripcionesAbiertas.set(reunion.inscripcionesAbiertas);
        this.bautismo.set(reunion.bautismo);
        this.actualizarControlesBautismo();
        if (!reunion.inscripcionesAbiertas) {
          this.avisoCierre.set('Esta reunión está cerrada y ya no recibe inscripciones.');
        }
      },
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible cargar esta reunión.',
        statusMessages: { 404: 'El enlace de inscripción no es válido o ya no existe.' },
      })),
    });
  }

  enviar(): void {
    if (this.form.invalid || this.enviando() || this.inscripcionesAbiertas() !== true) {
      this.form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const request: CrearBienvenidaInscripcionRequest = {
      nombre: value.nombre.trim(),
      apellido: value.apellido.trim(),
      telefono: value.telefono.trim(),
      invitadoPor: value.invitadoPor.trim(),
      tiempoIglesia: value.tiempoIglesia.trim(),
      menosSeisMeses: value.menosSeisMeses!,
      bautizado: value.bautizado!,
      edad: value.edad!,
      deseaBautizarse: value.deseaBautizarse,
      bautismoHorarioId: value.bautismoHorarioId,
      bautismoRedId: value.bautismoRedId,
    };

    this.enviando.set(true);
    this.error.set('');
    this.service.inscribir(this.token, request).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: response => {
        const detalle = response.resultado?.trim();
        this.confirmacion.set(detalle && !['INSCRITO', 'INSCRIPCION_REGISTRADA'].includes(detalle)
          ? detalle
          : request.deseaBautizarse
            ? `Inscripción de Bienvenida y Bautismos confirmada para ${request.nombre} ${request.apellido}.`
            : `Inscripción confirmada para ${request.nombre} ${request.apellido}.`);
      },
      error: error => this.manejarErrorEnvio(error),
    });
  }

  private manejarErrorEnvio(error: unknown): void {
    const message = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message.toLowerCase()
      : '';
    if (error instanceof HttpErrorResponse && (error.status === 410 || message.includes('cerrad'))) {
      this.inscripcionesAbiertas.set(false);
      this.avisoCierre.set('Esta reunión está cerrada y ya no recibe inscripciones.');
      return;
    }
    if (error instanceof HttpErrorResponse && error.status === 409 && message.includes('bautismo')) {
      this.bautismo.set(null);
      this.actualizarControlesBautismo();
      this.error.set('La jornada de Bautismos ya no está disponible. Puedes enviar nuevamente tu inscripción de Bienvenida.');
      return;
    }
    this.error.set(this.errorMapper.message(error, {
      fallback: 'No fue posible completar la inscripción.',
      statusMessages: { 409: 'Ya existe una inscripción con este teléfono para la reunión.' },
    }));
  }

  private actualizarControlesBautismo(): void {
    const disponible = this.bautismo() !== null;
    if (this.form.controls.bautizado.value === false && disponible) {
      this.form.controls.deseaBautizarse.enable({ emitEvent: false });
      this.actualizarOpcionesBautismo();
      return;
    }
    this.form.controls.deseaBautizarse.reset(null, { emitEvent: false });
    this.form.controls.deseaBautizarse.disable({ emitEvent: false });
    this.desactivarOpcionesBautismo();
  }

  private actualizarOpcionesBautismo(): void {
    if (this.form.controls.deseaBautizarse.value === true && this.bautismo()) {
      this.form.controls.bautismoHorarioId.enable({ emitEvent: false });
      this.form.controls.bautismoRedId.enable({ emitEvent: false });
      return;
    }
    this.desactivarOpcionesBautismo();
  }

  private desactivarOpcionesBautismo(): void {
    this.form.controls.bautismoHorarioId.reset(null, { emitEvent: false });
    this.form.controls.bautismoRedId.reset(null, { emitEvent: false });
    this.form.controls.bautismoHorarioId.disable({ emitEvent: false });
    this.form.controls.bautismoRedId.disable({ emitEvent: false });
  }
}
