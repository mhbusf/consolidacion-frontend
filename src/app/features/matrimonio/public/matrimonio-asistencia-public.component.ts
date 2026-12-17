import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, HostListener, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { EMPTY, finalize, switchMap } from 'rxjs';
import { MatrimonioAsistenciaPublica } from '../../../core/models/matrimonio.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { MatrimonioService } from '../../../core/services/matrimonio.service';

@Component({
  selector: 'app-matrimonio-asistencia-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './matrimonio-asistencia-public.component.html',
  styleUrl: '../matrimonio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatrimonioAsistenciaPublicComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(MatrimonioService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.nonNullable.group({ inscripcionId: ['', Validators.required] });
  readonly data = signal<MatrimonioAsistenciaPublica | null>(null);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly enviado = signal(false);
  readonly error = signal('');
  private refreshTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit(): void {
    this.cargar(true);
    this.refreshTimer = setInterval(() => this.cargar(false), 60_000);
  }

  ngOnDestroy(): void {
    if (this.refreshTimer !== null) clearInterval(this.refreshTimer);
  }

  @HostListener('window:focus')
  alRecuperarFoco(): void {
    this.cargar(false);
  }

  @HostListener('document:visibilitychange')
  alCambiarVisibilidad(): void {
    if (document.visibilityState === 'visible') this.cargar(false);
  }

  private cargar(inicial: boolean): void {
    if (inicial) this.cargando.set(true);
    this.service.infoAsistencia(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (inicial) this.cargando.set(false); }),
    ).subscribe({
      next: data => {
        this.data.set(data);
        if (!data.habilitada) this.form.reset({ inscripcionId: '' });
      },
      error: error => {
        this.data.update(actual => actual ? { ...actual, habilitada: false, parejas: [] } : null);
        this.error.set(this.errorMapper.message(error, { statusMessages: { 404: 'Este código QR no es válido.' } }));
      },
    });
  }

  registrar(): void {
    if (this.form.invalid || this.enviando() || !this.data()?.habilitada) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    const inscripcionId = this.form.getRawValue().inscripcionId;
    this.service.infoAsistencia(this.token).pipe(
      switchMap(data => {
        this.data.set(data);
        if (!data.habilitada || !data.parejas.some(pareja => pareja.inscripcionId === inscripcionId)) {
          this.form.reset({ inscripcionId: '' });
          this.error.set('La asistencia ya no está habilitada para esta clase.');
          return EMPTY;
        }
        return this.service.registrarAsistencia(this.token, inscripcionId);
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => {
        this.enviado.set(true);
        this.data.update(data => data ? { ...data, habilitada: false, parejas: [] } : null);
        this.form.reset({ inscripcionId: '' });
      },
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible registrar la asistencia.',
        statusMessages: { 409: 'La asistencia solo está habilitada durante la fecha de esta clase.' },
      })),
    });
  }

  fecha(value: string): string {
    return new Intl.DateTimeFormat('es-CL', { dateStyle: 'full' }).format(new Date(`${value}T12:00:00`));
  }
}
