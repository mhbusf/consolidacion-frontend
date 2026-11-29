import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DiscipuladoAsistencia, DiscipuladoLiderDetalle } from '../../../core/models/discipulado.model';
import { DiscipuladoService } from '../../../core/services/discipulado.service';

@Component({
  selector: 'app-discipulado-lider-detalle',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './discipulado-lider-detalle.component.html',
  styleUrl: '../discipulado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscipuladoLiderDetalleComponent implements OnInit {
  private readonly service = inject(DiscipuladoService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private readonly inscripcionId = Number(this.route.snapshot.paramMap.get('inscripcionId'));

  readonly participante = signal<DiscipuladoLiderDetalle | null>(null);
  readonly cargando = signal(true);
  readonly enviando = signal(false);
  readonly mutando = signal<number | null>(null);
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly feedback = new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.maxLength(5000), control => control.value.trim() ? null : { required: true }] });

  ngOnInit(): void {
    if (!Number.isInteger(this.inscripcionId) || this.inscripcionId <= 0) {
      void this.router.navigate(['/discipulado/lider']);
      return;
    }
    this.cargar();
  }

  cargar(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.detalleLider(this.inscripcionId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: participante => this.participante.set(participante),
      error: () => this.error.set('El participante no existe o ya no está asignado a tu portal.'),
    });
  }

  cambiarAsistencia(asistencia: DiscipuladoAsistencia): void {
    if (!asistencia.puedeModificar || this.mutando() !== null) return;
    this.mutando.set(asistencia.leccionId);
    this.error.set('');
    this.service.actualizarAsistenciaLider(this.inscripcionId, asistencia.leccionId, !asistencia.asistio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.mutando.set(null)),
    ).subscribe({
      next: () => { this.mensaje.set('Asistencia actualizada.'); this.cargar(); },
      error: () => this.error.set('No fue posible actualizar la asistencia. El backend puede haber cerrado esta lección.'),
    });
  }

  guardarFeedback(): void {
    const contenido = this.feedback.value.trim();
    if (!contenido || this.feedback.invalid || this.enviando()) {
      this.feedback.markAsTouched();
      return;
    }
    this.enviando.set(true);
    this.error.set('');
    this.service.crearFeedback(this.inscripcionId, contenido).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.enviando.set(false)),
    ).subscribe({
      next: creado => {
        this.participante.update(actual => actual ? { ...actual, feedback: [creado, ...actual.feedback] } : actual);
        this.feedback.reset();
        this.mensaje.set('Feedback guardado.');
      },
      error: () => this.error.set('No fue posible guardar el feedback. Tu texto se conservó.'),
    });
  }

  progreso(): number {
    return Math.min(12, Math.max(0, this.participante()?.progreso.leccionesCompletadas ?? 0));
  }

  nombreParticipante(participante: DiscipuladoLiderDetalle): string {
    return `${participante.nombre} ${participante.apellido}`.trim();
  }

  telefonoHref(telefono: string): string {
    return `tel:+${telefono.replace(/\D/g, '')}`;
  }
}
