import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { Comuna } from '../../../core/models/consolidado.model';
import { ComunaService } from '../../../core/services/comuna.service';
import { DiscipuladoService } from '../../../core/services/discipulado.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';
import { DiscipuladoLeccionPublica } from '../../../core/models/discipulado.model';

@Component({
  selector: 'app-discipulado-inscripcion-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './discipulado-inscripcion-public.component.html',
  styleUrl: '../discipulado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscipuladoInscripcionPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(DiscipuladoService);
  private readonly comunaService = inject(ComunaService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    apellido: ['', [Validators.required, Validators.maxLength(120)]],
    telefono: ['', [Validators.required, Validators.maxLength(30), TelefonoChilenoValidator.validarConCodigoPais()]],
    comuna: [{ value: '', disabled: true }, Validators.required],
    liderGdc: ['', [Validators.required, Validators.maxLength(180), Validators.pattern(/\S+\s+\S+/)]],
  });
  readonly cicloNombre = signal('');
  readonly mensajeCierre = signal('');
  readonly lecciones = signal<DiscipuladoLeccionPublica[]>([]);
  readonly abierto = signal<boolean | null>(null);
  readonly comunas = signal<{ provincia: string; items: Comuna[] }[]>([]);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly error = signal('');
  readonly mensaje = signal('');

  ngOnInit(): void {
    this.service.infoInscripcion(this.token).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: info => {
        this.cicloNombre.set(info.nombre);
        this.abierto.set(info.inscripcionesAbiertas);
        this.mensajeCierre.set(info.mensajeCierre ?? 'Las inscripciones de este ciclo están cerradas.');
        this.lecciones.set(info.lecciones);
      },
      error: () => this.error.set('Este enlace de inscripción no está disponible.'),
    });
    this.comunaService.listarTodas().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: comunas => {
        const grupos = new Map<string, Comuna[]>();
        for (const comuna of comunas) grupos.set(comuna.provincia, [...(grupos.get(comuna.provincia) ?? []), comuna]);
        this.comunas.set([...grupos].map(([provincia, items]) => ({ provincia, items })).sort((a, b) => a.provincia.localeCompare(b.provincia, 'es')));
        this.form.controls.comuna.enable({ emitEvent: false });
      },
      error: () => this.error.set('No fue posible cargar las comunas. Intenta nuevamente.'),
    });
  }

  enviar(): void {
    if (this.form.invalid || this.enviando() || this.enviado() || this.abierto() !== true) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    this.service.inscribir(this.token, this.form.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => {
        this.enviado.set(true);
        this.form.disable();
        this.mensaje.set('Tu inscripción fue recibida correctamente. Nos alegra acompañarte en este proceso.');
      },
      error: error => this.error.set(this.mensajeInscripcion(error)),
    });
  }

  private mensajeInscripcion(error: unknown): string {
    if (!(error instanceof HttpErrorResponse)) return 'No fue posible completar la inscripción. Intenta nuevamente.';
    const backendMessage = typeof error.error?.message === 'string' ? error.error.message.toLowerCase() : '';
    if (error.status === 409 && backendMessage.includes('cerrad')) return 'Las inscripciones de este ciclo ya están cerradas.';
    if (error.status === 404 || error.status === 409 || error.status === 422) {
      return 'No pudimos confirmar que hayas completado Encuentro de Poder con estos datos. Si necesitas ayuda, comunícate con un líder.';
    }
    if (error.status === 410 || error.status === 423) return 'Las inscripciones de este ciclo ya están cerradas.';
    if (error.status === 403) return 'No pudimos confirmar los requisitos para esta inscripción. Si necesitas ayuda, comunícate con un líder.';
    return 'No fue posible completar la inscripción. Revisa tus datos e intenta nuevamente.';
  }
}
