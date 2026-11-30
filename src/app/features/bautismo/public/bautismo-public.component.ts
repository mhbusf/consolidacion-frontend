import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { BautismoHorario, BautismoRed, CrearBautismoInscripcionRequest } from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

function textoRequerido(control: AbstractControl): ValidationErrors | null {
  return typeof control.value === 'string' && control.value.trim().length > 0 ? null : { required: true };
}

function numeroEntero(control: AbstractControl): ValidationErrors | null {
  return control.value === null || control.value === '' || Number.isInteger(Number(control.value))
    ? null : { integer: true };
}

@Component({
  selector: 'app-bautismo-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bautismo-public.component.html',
  styleUrl: './bautismo-public.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BautismoPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(BautismoService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.group({
    nombreCompleto: this.fb.nonNullable.control('', [textoRequerido, Validators.minLength(3), Validators.maxLength(180)]),
    telefono: this.fb.nonNullable.control('', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]),
    edad: this.fb.nonNullable.control<number | null>(null, [Validators.required, Validators.min(0), Validators.max(130), numeroEntero]),
    horarioId: this.fb.nonNullable.control<number | null>(null, Validators.required),
    servidorGdc: this.fb.nonNullable.control('', [textoRequerido, Validators.maxLength(180)]),
    redId: this.fb.nonNullable.control<number | null>(null, Validators.required),
  });

  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly jornadaNombre = signal('');
  readonly fecha = signal<string | null>(null);
  readonly horarios = signal<BautismoHorario[]>([]);
  readonly redes = signal<Pick<BautismoRed, 'id' | 'nombre'>[]>([]);
  readonly inscripcionesAbiertas = signal<boolean | null>(null);
  readonly confirmacion = signal('');
  readonly avisoCierre = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.service.jornadaPublica(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: jornada => {
        this.jornadaNombre.set(jornada.jornadaNombre);
        this.fecha.set(jornada.fecha);
        this.horarios.set(jornada.horarios);
        this.redes.set(jornada.redes);
        this.inscripcionesAbiertas.set(jornada.inscripcionesAbiertas);
        if (!jornada.inscripcionesAbiertas) this.avisoCierre.set('Esta jornada ya no recibe inscripciones.');
      },
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible cargar esta jornada.',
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
    const request: CrearBautismoInscripcionRequest = {
      nombreCompleto: value.nombreCompleto.trim(),
      telefono: value.telefono.trim(),
      edad: value.edad!,
      horarioId: value.horarioId!,
      servidorGdc: value.servidorGdc.trim(),
      redId: value.redId!,
    };
    this.enviando.set(true);
    this.error.set('');
    this.service.inscribir(this.token, request).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => this.confirmacion.set(`Inscripción confirmada para ${request.nombreCompleto}.`),
      error: error => this.manejarError(error),
    });
  }

  private manejarError(error: unknown): void {
    const message = error instanceof HttpErrorResponse && typeof error.error?.message === 'string'
      ? error.error.message.toLowerCase() : '';
    if (error instanceof HttpErrorResponse && (error.status === 410 || message.includes('cerrad'))) {
      this.inscripcionesAbiertas.set(false);
      this.avisoCierre.set('Esta jornada ya no recibe inscripciones.');
      return;
    }
    this.error.set(this.errorMapper.message(error, {
      fallback: 'No fue posible completar la inscripción.',
      statusMessages: { 409: 'Este teléfono ya está inscrito en la jornada.' },
    }));
  }
}
