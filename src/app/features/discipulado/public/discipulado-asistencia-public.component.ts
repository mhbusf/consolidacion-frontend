import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { finalize } from 'rxjs';
import { DiscipuladoPublicoAsistencia } from '../../../core/models/discipulado.model';
import { DiscipuladoService } from '../../../core/services/discipulado.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

@Component({
  selector: 'app-discipulado-asistencia-public',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './discipulado-asistencia-public.component.html',
  styleUrl: '../discipulado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscipuladoAsistenciaPublicComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(DiscipuladoService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly token = this.route.snapshot.paramMap.get('token') ?? '';

  readonly form = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    apellido: ['', [Validators.required, Validators.maxLength(120)]],
    telefono: ['', [Validators.required, TelefonoChilenoValidator.validarConCodigoPais()]],
  });
  readonly info = signal<DiscipuladoPublicoAsistencia | null>(null);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly registrada = signal(false);
  readonly error = signal('');

  ngOnInit(): void {
    this.service.infoAsistencia(this.token).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: info => this.info.set(info),
      error: () => this.error.set('Este enlace de asistencia no está disponible.'),
    });
  }

  enviar(): void {
    if (this.form.invalid || this.enviando() || this.registrada() || !this.info()?.asistenciaHabilitada) {
      this.form.markAllAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    this.service.registrarAsistenciaPublica(this.token, this.form.getRawValue()).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: () => { this.registrada.set(true); this.form.disable(); },
      error: () => this.error.set('No fue posible registrar la asistencia. Verifica que uses los mismos datos de tu inscripción.'),
    });
  }
}
