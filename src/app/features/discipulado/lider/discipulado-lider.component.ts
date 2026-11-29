import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { DiscipuladoLiderCiclo, DiscipuladoParticipante } from '../../../core/models/discipulado.model';
import { DiscipuladoService } from '../../../core/services/discipulado.service';

@Component({
  selector: 'app-discipulado-lider',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './discipulado-lider.component.html',
  styleUrl: '../discipulado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscipuladoLiderComponent implements OnInit {
  private readonly service = inject(DiscipuladoService);
  private readonly destroyRef = inject(DestroyRef);
  private sequence = 0;

  readonly ciclos = signal<DiscipuladoLiderCiclo[]>([]);
  readonly cicloId = signal<number | null>(null);
  readonly participantes = signal<DiscipuladoParticipante[]>([]);
  readonly busqueda = signal('');
  readonly cargando = signal(true);
  readonly error = signal('');
  readonly filtrados = computed(() => {
    const termino = this.normalizar(this.busqueda());
    return termino
      ? this.participantes().filter(item => this.normalizar(`${this.nombreParticipante(item)} ${item.telefono} ${item.comuna}`).includes(termino))
      : this.participantes();
  });
  readonly completados = computed(() => this.participantes().filter(item => item.progreso.estado === 'COMPLETO').length);

  ngOnInit(): void {
    this.cargarCiclos();
  }

  cargarCiclos(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.ciclosLider().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (!this.cicloId()) this.cargando.set(false); }),
    ).subscribe({
      next: ciclos => {
        this.ciclos.set(ciclos);
        const ciclo = ciclos.find(item => item.estado === 'ABIERTO') ?? ciclos[0];
        this.cicloId.set(ciclo?.id ?? null);
        if (ciclo) this.cargarParticipantes();
      },
      error: () => this.error.set('No fue posible cargar tus ciclos de Discipulado.'),
    });
  }

  seleccionar(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.sequence++;
    this.cicloId.set(value ? Number(value) : null);
    this.participantes.set([]);
    this.busqueda.set('');
    if (value) this.cargarParticipantes();
    else this.cargando.set(false);
  }

  cargarParticipantes(): void {
    const cicloId = this.cicloId();
    if (!cicloId) return;
    const sequence = ++this.sequence;
    this.cargando.set(true);
    this.error.set('');
    this.service.participantesLider(cicloId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (sequence === this.sequence) this.cargando.set(false); }),
    ).subscribe({
      next: participantes => { if (sequence === this.sequence) this.participantes.set(participantes); },
      error: () => this.error.set('No fue posible cargar tus participantes asignados.'),
    });
  }

  progreso(participante: DiscipuladoParticipante): number {
    return Math.min(12, Math.max(0, participante.progreso.leccionesCompletadas));
  }

  nombreParticipante(participante: DiscipuladoParticipante): string {
    return `${participante.nombre} ${participante.apellido}`.trim();
  }

  telefonoHref(telefono: string): string {
    return `tel:+${telefono.replace(/\D/g, '')}`;
  }

  private normalizar(value: string): string {
    return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  }
}
