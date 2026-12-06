import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { CrearBienvenidaInscripcionRequest } from '../../../core/models/bienvenida.model';
import { BienvenidaService } from '../../../core/services/bienvenida.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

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
  });

  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly reunionNombre = signal('');
  readonly fecha = signal('');
  readonly inscripcionesAbiertas = signal<boolean | null>(null);
  readonly confirmacion = signal('');
  readonly avisoCierre = signal('');
  readonly error = signal('');

  ngOnInit(): void {
    this.service.reunionPublica(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: reunion => {
        this.reunionNombre.set(reunion.reunionNombre);
        this.fecha.set(reunion.fecha);
        this.inscripcionesAbiertas.set(reunion.inscripcionesAbiertas);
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
    this.error.set(this.errorMapper.message(error, {
      fallback: 'No fue posible completar la inscripción.',
      statusMessages: { 409: 'Ya existe una inscripción con este teléfono para la reunión.' },
    }));
  }

}
