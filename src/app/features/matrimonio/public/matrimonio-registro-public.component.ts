import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { MatrimonioCicloPublico, MatrimonioRegistroPublicoRequest, MatrimonioSituacion } from '../../../core/models/matrimonio.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';
import { textoMatrimonioNoVacio } from '../matrimonio.validators';

@Component({
  selector: 'app-matrimonio-registro-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './matrimonio-registro-public.component.html',
  styleUrl: '../matrimonio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatrimonioRegistroPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(MatrimonioService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.nonNullable.group({
    nombreEl: ['', [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]],
    telefonoEl: ['', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]],
    nombreElla: ['', [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]],
    telefonoElla: ['', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]],
    liderGdc: ['', [Validators.required, Validators.maxLength(180), textoMatrimonioNoVacio]],
    situacion: ['' as MatrimonioSituacion | '', Validators.required],
    fechaEstimadaBoda: [''],
  });
  readonly ciclo = signal<MatrimonioCicloPublico | null>(null);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.service.infoPublica(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: ciclo => this.ciclo.set(ciclo),
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible cargar el formulario.',
        statusMessages: { 404: 'Este enlace de inscripción no es válido o ya no existe.' },
      })),
    });
  }

  enviar(): void {
    if (this.form.invalid || this.enviando() || !this.ciclo()?.inscripcionesAbiertas) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const request: MatrimonioRegistroPublicoRequest = {
      nombreEl: value.nombreEl.trim(),
      telefonoEl: value.telefonoEl.trim(),
      nombreElla: value.nombreElla.trim(),
      telefonoElla: value.telefonoElla.trim(),
      liderGdc: value.liderGdc.trim(),
      situacion: value.situacion as MatrimonioSituacion,
      fechaEstimadaBoda: value.fechaEstimadaBoda || null,
    };
    this.enviando.set(true);
    this.error.set('');
    this.service.inscribir(this.token, request).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => this.enviado.set(true),
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible completar la inscripción.',
        statusMessages: { 409: 'Las inscripciones de este ciclo están cerradas.' },
      })),
    });
  }

  fecha(value: string): string {
    return new Intl.DateTimeFormat('es-CL', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    }).format(new Date(`${value}T12:00:00`));
  }
}
