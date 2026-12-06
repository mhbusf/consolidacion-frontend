import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  BautismoDashboard,
  BautismoInscripcion,
  BautismoJornada,
  BautismoRed,
  BautismoResumenRed,
  BautismoResultado,
} from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';

type FiltroResultado = 'TODOS' | BautismoResultado;

const DASHBOARD_VACIO: BautismoDashboard = {
  inscritos: 0,
  pendientes: 0,
  bautizados: 0,
  noBautizados: 0,
  porAnio: [],
  porRed: [],
};

@Component({
  selector: 'app-bautismo-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bautismo-admin.component.html',
  styleUrl: './bautismo-admin.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BautismoAdminComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(BautismoService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSequence = 0;
  private dashboardSequence = 0;
  private redesAnioSequence = 0;

  readonly jornadaForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
    fecha: ['', Validators.required],
    horarios: ['11:00, 19:00', Validators.required],
  });
  readonly redForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]],
  });

  readonly jornadas = signal<BautismoJornada[]>([]);
  readonly jornadaSeleccionadaId = signal<number | null>(null);
  readonly inscripciones = signal<BautismoInscripcion[]>([]);
  readonly redes = signal<BautismoRed[]>([]);
  readonly dashboard = signal<BautismoDashboard>(DASHBOARD_VACIO);
  readonly anioRedSeleccionado = signal<number | null>(null);
  readonly redesDelAnio = signal<BautismoResumenRed[]>([]);
  readonly busqueda = signal('');
  readonly filtro = signal<FiltroResultado>('TODOS');
  readonly redSeleccionadaId = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly cargandoInscripciones = signal(false);
  readonly cargandoRedesAnio = signal(false);
  readonly creandoJornada = signal(false);
  readonly creandoRed = signal(false);
  readonly cerrando = signal(false);
  readonly resultadosEnCurso = signal<ReadonlySet<number>>(new Set());
  readonly redesEnCurso = signal<ReadonlySet<number>>(new Set());
  readonly mensaje = signal('');
  readonly error = signal('');
  readonly copiado = signal(false);

  readonly jornadasOperativas = computed(() => this.jornadas().filter(item => !item.historica));
  readonly jornadaSeleccionada = computed(() =>
    this.jornadasOperativas().find(item => item.id === this.jornadaSeleccionadaId()) ?? null);
  readonly urlPublica = computed(() => {
    const token = this.jornadaSeleccionada()?.publicToken;
    return token ? `${window.location.origin}/bautismo/${token}` : '';
  });
  readonly metricasJornada = computed(() => {
    const lista = this.inscripciones();
    const pendientes = lista.filter(item => item.resultado === 'PENDIENTE').length;
    return {
      total: lista.length,
      pendientes,
      bautizados: lista.filter(item => item.resultado === 'BAUTIZADO').length,
      noBautizados: lista.filter(item => item.resultado === 'NO_BAUTIZADO').length,
      confirmados: lista.length - pendientes,
    };
  });
  readonly resumenRedesJornada = computed(() => {
    const resumen = new Map<number, BautismoResumenRed>();
    for (const item of this.inscripciones()) {
      const actual = resumen.get(item.redId) ?? {
        redId: item.redId,
        red: item.red,
        inscritos: 0,
        pendientes: 0,
        bautizados: 0,
        noBautizados: 0,
      };
      actual.inscritos++;
      if (item.resultado === 'PENDIENTE') actual.pendientes++;
      if (item.resultado === 'BAUTIZADO') actual.bautizados++;
      if (item.resultado === 'NO_BAUTIZADO') actual.noBautizados++;
      resumen.set(item.redId, actual);
    }
    return [...resumen.values()].sort((a, b) => a.red.localeCompare(b.red, 'es'));
  });
  readonly redSeleccionada = computed(() =>
    this.resumenRedesJornada().find(item => item.redId === this.redSeleccionadaId()) ?? null);
  readonly inscripcionesFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLocaleLowerCase('es');
    const filtro = this.filtro();
    const redId = this.redSeleccionadaId();
    return this.inscripciones().filter(item => {
      const coincide = !texto || `${item.nombreCompleto} ${item.telefono ?? ''} ${item.servidorGdc ?? ''} ${item.red}`
        .toLocaleLowerCase('es').includes(texto);
      return coincide && (redId === null || item.redId === redId)
        && (filtro === 'TODOS' || item.resultado === filtro);
    });
  });

  ngOnInit(): void {
    this.cargarJornadas();
    this.cargarRedes();
    this.cargarDashboard();
  }

  crearJornada(): void {
    if (this.jornadaForm.invalid || this.creandoJornada()) {
      this.jornadaForm.markAllAsTouched();
      return;
    }
    const value = this.jornadaForm.getRawValue();
    const horarios = value.horarios.split(',').map(item => item.trim()).filter(Boolean);
    if (!horarios.length || horarios.some(item => !/^([01]\d|2[0-3]):[0-5]\d$/.test(item))) {
      this.error.set('Ingresa los horarios separados por coma en formato HH:mm. Ejemplo: 11:00, 19:00.');
      return;
    }
    this.creandoJornada.set(true);
    this.limpiarMensajes();
    this.service.crearJornada({ nombre: value.nombre.trim(), fecha: value.fecha, horarios }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.creandoJornada.set(false)),
    ).subscribe({
      next: jornada => {
        this.jornadas.update(items => [jornada, ...items]);
        this.jornadaForm.reset({ nombre: '', fecha: '', horarios: '11:00, 19:00' });
        this.mensaje.set('Jornada creada. El formulario público ya está disponible.');
        this.seleccionarJornada(jornada.id);
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible crear la jornada.' })),
    });
  }

  seleccionarJornada(id: number): void {
    if (!this.jornadasOperativas().some(item => item.id === id)) return;
    this.jornadaSeleccionadaId.set(id);
    this.inscripciones.set([]);
    this.busqueda.set('');
    this.filtro.set('TODOS');
    this.redSeleccionadaId.set(null);
    this.copiado.set(false);
    this.cargarInscripciones(id);
  }

  seleccionarRed(redId: number | null): void {
    this.redSeleccionadaId.set(this.redSeleccionadaId() === redId ? null : redId);
  }

  cerrarJornada(): void {
    const jornada = this.jornadaSeleccionada();
    if (!jornada || jornada.estado === 'CERRADO' || this.cerrando()) return;
    if (!window.confirm(`¿Cerrar las inscripciones de ${jornada.nombre}?`)) return;
    this.cerrando.set(true);
    this.limpiarMensajes();
    this.service.cerrarJornada(jornada.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cerrando.set(false)),
    ).subscribe({
      next: () => {
        this.jornadas.update(items => items.map(item => item.id === jornada.id ? { ...item, estado: 'CERRADO' } : item));
        this.mensaje.set('Jornada cerrada. El formulario ya no recibe inscripciones.');
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cerrar la jornada.' })),
    });
  }

  crearRed(): void {
    if (this.redForm.invalid || this.creandoRed()) {
      this.redForm.markAllAsTouched();
      return;
    }
    const nombre = this.redForm.getRawValue().nombre.trim();
    this.creandoRed.set(true);
    this.limpiarMensajes();
    this.service.crearRed(nombre).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.creandoRed.set(false)),
    ).subscribe({
      next: red => {
        this.redes.update(items => [...items, red].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
        this.redForm.reset();
        this.mensaje.set('Red agregada al formulario público.');
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible crear la red.' })),
    });
  }

  cambiarEstadoRed(red: BautismoRed): void {
    if (this.redesEnCurso().has(red.id)) return;
    this.redesEnCurso.update(ids => new Set(ids).add(red.id));
    this.service.actualizarEstadoRed(red.id, !red.activa).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.redesEnCurso.update(ids => this.sinId(ids, red.id))),
    ).subscribe({
      next: actualizada => this.redes.update(items => items.map(item => item.id === actualizada.id ? actualizada : item)),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar la red.' })),
    });
  }

  actualizarResultado(inscripcion: BautismoInscripcion, resultado: BautismoResultado): void {
    if (inscripcion.resultado === resultado || this.resultadosEnCurso().has(inscripcion.id)) return;
    this.resultadosEnCurso.update(ids => new Set(ids).add(inscripcion.id));
    this.service.actualizarResultado(inscripcion.id, resultado).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.resultadosEnCurso.update(ids => this.sinId(ids, inscripcion.id))),
    ).subscribe({
      next: actualizada => {
        this.inscripciones.update(items => items.map(item => item.id === actualizada.id ? actualizada : item));
        this.cargarDashboard();
      },
      error: error => {
        this.inscripciones.update(items => [...items]);
        this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar el resultado.' }));
      },
    });
  }

  seleccionarAnioRed(anio: number): void {
    if (anio === this.anioRedSeleccionado()) return;
    this.anioRedSeleccionado.set(anio);
    this.cargarRedesPorAnio(anio);
  }

  async copiarEnlace(): Promise<void> {
    if (!this.urlPublica()) return;
    try {
      await navigator.clipboard.writeText(this.urlPublica());
      this.copiado.set(true);
    } catch {
      this.error.set('No fue posible copiar el enlace. Puedes seleccionarlo manualmente.');
    }
  }

  etiquetaResultado(resultado: BautismoResultado): string {
    if (resultado === 'BAUTIZADO') return 'Bautizado';
    if (resultado === 'NO_BAUTIZADO') return 'No bautizado';
    return 'Pendiente';
  }

  private cargarJornadas(): void {
    this.cargando.set(true);
    this.service.jornadas().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: jornadas => {
        this.jornadas.set(jornadas);
        const operativas = jornadas.filter(item => !item.historica);
        const seleccionada = operativas.find(item => item.id === this.jornadaSeleccionadaId()) ?? operativas[0];
        if (seleccionada) {
          this.seleccionarJornada(seleccionada.id);
        } else {
          this.jornadaSeleccionadaId.set(null);
          this.inscripciones.set([]);
        }
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las jornadas.' })),
    });
  }

  private cargarRedes(): void {
    this.service.redes().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: redes => this.redes.set(redes),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las redes.' })),
    });
  }

  private cargarDashboard(): void {
    const sequence = ++this.dashboardSequence;
    this.service.dashboard().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: dashboard => {
        if (sequence !== this.dashboardSequence) return;
        this.dashboard.set(dashboard);
        const anios = dashboard.porAnio.map(item => item.anio);
        const seleccionado = this.anioRedSeleccionado();
        const anio = seleccionado !== null && anios.includes(seleccionado) ? seleccionado : (anios[0] ?? null);
        this.anioRedSeleccionado.set(anio);
        if (anio === null) {
          this.redesDelAnio.set([]);
        } else {
          this.cargarRedesPorAnio(anio);
        }
      },
      error: error => {
        if (sequence === this.dashboardSequence) {
          this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar el dashboard.' }));
        }
      },
    });
  }

  private cargarRedesPorAnio(anio: number): void {
    const sequence = ++this.redesAnioSequence;
    this.cargandoRedesAnio.set(true);
    this.service.dashboard(anio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (sequence === this.redesAnioSequence) this.cargandoRedesAnio.set(false); }),
    ).subscribe({
      next: dashboard => {
        if (sequence === this.redesAnioSequence && anio === this.anioRedSeleccionado()) {
          this.redesDelAnio.set(dashboard.porRed);
        }
      },
      error: error => {
        if (sequence === this.redesAnioSequence) {
          this.redesDelAnio.set([]);
          this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las redes del año.' }));
        }
      },
    });
  }

  private cargarInscripciones(jornadaId: number): void {
    const sequence = ++this.loadSequence;
    this.cargandoInscripciones.set(true);
    this.service.inscripciones(jornadaId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (sequence === this.loadSequence) this.cargandoInscripciones.set(false); }),
    ).subscribe({
      next: items => {
        if (sequence === this.loadSequence && jornadaId === this.jornadaSeleccionadaId()) this.inscripciones.set(items);
      },
      error: error => {
        if (sequence === this.loadSequence) {
          this.inscripciones.set([]);
          this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las inscripciones.' }));
        }
      },
    });
  }

  private sinId(ids: ReadonlySet<number>, id: number): ReadonlySet<number> {
    const next = new Set(ids);
    next.delete(id);
    return next;
  }

  private limpiarMensajes(): void {
    this.mensaje.set('');
    this.error.set('');
  }
}
