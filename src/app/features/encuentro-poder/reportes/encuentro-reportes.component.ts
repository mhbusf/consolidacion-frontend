import { DatePipe, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import {
  EncuentroCumplimientoFeedback,
  EncuentroMentorCumplimientoFeedback,
} from '../../../core/models/encuentro-mentoria.model';
import {
  EncuentroCiclo,
  EncuentroDashboard,
  EncuentroParticipante,
  EncuentroNoContinuidad,
  EncuentroTipoReporte,
  EncuentroResumenGeneral,
} from '../../../core/models/encuentro-poder.model';
import { EncuentroPoderService } from '../../../core/services/encuentro-poder.service';
import { EncuentroMentoriaService } from '../../../core/services/encuentro-mentoria.service';

interface InformeFeedbackMentor {
  mentor: EncuentroMentorCumplimientoFeedback['mentor'];
  requeridos: number;
  cumplidos: number;
  porcentaje: number;
  periodos: Array<{
    semana: number;
    cumplimiento: EncuentroMentorCumplimientoFeedback | null;
  }>;
}

@Component({
  selector: 'app-encuentro-reportes',
  standalone: true,
  imports: [DatePipe],
  templateUrl: './encuentro-reportes.component.html',
  styleUrl: './encuentro-reportes.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class EncuentroReportesComponent {
  private readonly service = inject(EncuentroPoderService);
  private readonly mentoriaService = inject(EncuentroMentoriaService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private requestSequence = 0;
  private complianceRequestSequence = 0;
  private exportSequence = 0;

  readonly ciclos = signal<EncuentroCiclo[]>([]);
  readonly cicloSeleccionado = signal<number | null>(null);
  readonly dashboard = signal<EncuentroDashboard | null>(null);
  readonly resumenGeneral = signal<EncuentroResumenGeneral | null>(null);
  readonly temporadaSeleccionada = signal<number | null>(null);
  readonly cumplimientoFeedback = signal<EncuentroCumplimientoFeedback | null>(null);
  readonly cargandoCiclos = signal(true);
  readonly cargando = signal(false);
  readonly cargandoResumen = signal(true);
  readonly cargandoCumplimiento = signal(false);
  readonly exportando = signal<EncuentroTipoReporte | null>(null);
  readonly exportandoPdf = signal(false);
  readonly error = signal('');
  readonly errorResumen = signal('');
  readonly accionError = signal<'CICLOS' | 'DASHBOARD' | null>(null);
  readonly reintegrando = signal<number | null>(null);
  readonly mensaje = signal('');
  readonly errorCumplimiento = signal('');
  readonly errorPdf = signal('');

  readonly temporadas = computed(() => [...new Set(
    (this.resumenGeneral()?.ciclosCerrados ?? []).map(ciclo => Number(ciclo.fechaInicio.slice(0, 4))),
  )].sort((a, b) => b - a));

  readonly graduacionesRegistradas = computed(() =>
    (this.resumenGeneral()?.ciclosCerrados ?? []).reduce((total, ciclo) => total + ciclo.graduados, 0));

  readonly graduacionesAdicionales = computed(() =>
    Math.max(0, this.graduacionesRegistradas() - (this.resumenGeneral()?.graduados ?? 0)));

  readonly clasesObligatorias = computed(() => {
    const data = this.dashboard();
    if (!data) return [];
    const ids = new Set(data.ciclo.clases.filter(clase => clase.obligatoria).map(clase => clase.id));
    return data.clases.filter(clase => ids.has(clase.claseId));
  });

  readonly noCumplen = computed(() => {
    const data = this.dashboard();
    if (!data) return [];
    return data.participantes
      .filter(participante => this.clasesAusentesFinalizadas(participante).length > 0)
      .sort((a, b) => this.clasesAusentesFinalizadas(b).length - this.clasesAusentesFinalizadas(a).length
        || a.persona.nombreCompleto.localeCompare(b.persona.nombreCompleto, 'es'));
  });

  readonly seguimientoPorClase = computed(() => {
    const data = this.dashboard();
    if (!data) return [];
    return data.ciclo.clases
      .filter(clase => clase.obligatoria && clase.estado === 'FINALIZADA')
      .sort((a, b) => a.orden - b.orden)
      .map(clase => ({
        clase,
        participantes: data.participantes.filter(participante =>
          !participante.asistencias.some(asistencia => asistencia.claseId === clase.id)),
      }));
  });

  readonly enProceso = computed(() => {
    const data = this.dashboard();
    if (!data) return [];
    const noCumplenIds = new Set(this.noCumplen().map(participante => participante.persona.id));
    return data.participantes.filter(participante =>
      participante.estado !== 'COMPLETO' && !noCumplenIds.has(participante.persona.id));
  });

  readonly noGraduados = computed(() =>
    this.dashboard()?.participantes.filter(participante => participante.estado !== 'COMPLETO') ?? []);

  readonly informeFeedbackPorMentor = computed<InformeFeedbackMentor[]>(() => {
    const data = this.cumplimientoFeedback();
    if (!data) return [];
    const mentores = new Map<number, {
      mentor: EncuentroMentorCumplimientoFeedback['mentor'];
      requeridos: number;
      cumplidos: number;
      semanas: Map<number, EncuentroMentorCumplimientoFeedback>;
    }>();
    for (const periodo of data.periodos) {
      for (const cumplimiento of periodo.mentores) {
        const actual = mentores.get(cumplimiento.mentor.id) ?? {
          mentor: cumplimiento.mentor,
          requeridos: 0,
          cumplidos: 0,
          semanas: new Map<number, EncuentroMentorCumplimientoFeedback>(),
        };
        actual.requeridos += cumplimiento.requeridos;
        actual.cumplidos += cumplimiento.cumplidos;
        actual.semanas.set(periodo.semana, cumplimiento);
        mentores.set(cumplimiento.mentor.id, actual);
      }
    }
    return [...mentores.values()]
      .map(item => ({
        mentor: item.mentor,
        requeridos: item.requeridos,
        cumplidos: item.cumplidos,
        porcentaje: item.requeridos ? Math.round(item.cumplidos * 100 / item.requeridos) : 0,
        periodos: data.periodos.map(periodo => ({
          semana: periodo.semana,
          cumplimiento: item.semanas.get(periodo.semana) ?? null,
        })),
      }))
      .sort((a, b) => this.nombrePersonaMentor(a.mentor).localeCompare(this.nombrePersonaMentor(b.mentor), 'es'));
  });

  constructor() {
    this.cargarResumenGeneral();
    this.cargarCiclos();
  }

  recargarResumenGeneral(): void {
    this.cargarResumenGeneral();
  }

  seleccionarCiclo(event: Event): void {
    const cicloId = Number((event.target as HTMLSelectElement).value);
    if (!Number.isFinite(cicloId) || cicloId <= 0) return;
    this.exportSequence++;
    this.exportando.set(null);
    this.cicloSeleccionado.set(cicloId);
    this.mensaje.set('');
    this.cargarDashboard(cicloId);
    this.cargarCumplimientoFeedback(cicloId);
  }

  seleccionarTemporada(event: Event): void {
    const anio = Number((event.target as HTMLSelectElement).value);
    this.temporadaSeleccionada.set(Number.isInteger(anio) && anio > 0 ? anio : null);
  }

  recargar(): void {
    if (this.accionError() === 'CICLOS') {
      this.cargarCiclos();
      return;
    }
    const cicloId = this.cicloSeleccionado();
    if (cicloId) this.cargarDashboard(cicloId);
  }

  exportar(tipo: EncuentroTipoReporte): void {
    const cicloId = this.cicloSeleccionado();
    const data = this.dashboard();
    if (!cicloId || !data || this.exportando()) return;

    this.error.set('');
    this.accionError.set(null);
    this.exportando.set(tipo);
    const sequence = ++this.exportSequence;
    this.service.exportarReporte(cicloId, tipo).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (sequence === this.exportSequence) this.exportando.set(null);
      }),
    ).subscribe({
      next: blob => {
        if (sequence === this.exportSequence) this.descargar(blob, this.nombreArchivo(data.ciclo, tipo));
      },
      error: error => {
        if (sequence !== this.exportSequence) return;
        this.error.set(this.mensajeError(error, 'No fue posible generar el reporte Excel.'));
      },
    });
  }

  exportarTemporadaPdf(): void {
    const anio = this.temporadaSeleccionada();
    if (!anio || this.exportandoPdf()) return;
    this.exportandoPdf.set(true);
    this.errorPdf.set('');
    this.service.exportarReporteTemporadaPdf(anio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportandoPdf.set(false)),
    ).subscribe({
      next: response => {
        if (!response.body || response.body.size === 0) {
          this.errorPdf.set('El archivo PDF llegó vacío.');
          return;
        }
        this.descargar(response.body, this.nombreArchivoPdf(
          response.headers.get('Content-Disposition'), anio));
      },
      error: error => this.errorPdf.set(this.mensajeError(error,
        'No fue posible generar el informe PDF de la temporada.')),
    });
  }

  porcentaje(presentes: number, inscritos: number): number {
    return inscritos ? Math.round(presentes * 100 / inscritos) : 0;
  }

  clasesAusentesFinalizadas(participante: EncuentroParticipante): string[] {
    const data = this.dashboard();
    if (!data) return [];
    const presentes = new Set(participante.asistencias.map(asistencia => asistencia.claseId));
    return data.ciclo.clases
      .filter(clase => clase.obligatoria && clase.estado === 'FINALIZADA' && !presentes.has(clase.id))
      .sort((a, b) => a.orden - b.orden)
      .map(clase => clase.nombre);
  }

  situacion(participante: EncuentroParticipante): 'GRADUADO' | 'NO CUMPLE' | 'EN PROCESO' {
    if (participante.estado === 'COMPLETO') return 'GRADUADO';
    return this.clasesAusentesFinalizadas(participante).length ? 'NO CUMPLE' : 'EN PROCESO';
  }

  motivoContinuidad(registro: EncuentroNoContinuidad): string {
    return registro.motivo === 'INASISTENCIA_CLASE_1' ? 'Inasistencia a Clase 1' : registro.motivo;
  }

  nombreMentor(mentor: EncuentroMentorCumplimientoFeedback['mentor']): string {
    return this.nombrePersonaMentor(mentor);
  }

  estadoCumplimiento(item: { requeridos: number; cumplidos: number } | null): 'Sí' | 'No' | 'Parcial' | 'No aplica' {
    if (!item || item.requeridos === 0) return 'No aplica';
    if (item.cumplidos === 0) return 'No';
    return item.cumplidos === item.requeridos ? 'Sí' : 'Parcial';
  }

  recargarCumplimiento(): void {
    const cicloId = this.cicloSeleccionado();
    if (cicloId) this.cargarCumplimientoFeedback(cicloId);
  }

  reintegrar(registro: EncuentroNoContinuidad): void {
    const cicloId = this.cicloSeleccionado();
    if (!cicloId || this.reintegrando() !== null || registro.estadoActual !== 'NO_CONTINUA') return;
    this.reintegrando.set(registro.inscripcionId);
    this.error.set('');
    this.mensaje.set('');
    this.service.reintegrar(registro.inscripcionId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (this.reintegrando() === registro.inscripcionId) this.reintegrando.set(null);
      }),
    ).subscribe({
      next: () => {
        if (this.cicloSeleccionado() !== cicloId) return;
        this.mensaje.set(`${registro.persona.nombreCompleto} se reincorporó sin asignación de mentor.`);
        this.cargarDashboard(cicloId);
      },
      error: error => {
        if (this.cicloSeleccionado() === cicloId) {
          this.error.set(this.mensajeError(error, 'No fue posible reincorporar a la persona.'));
        }
      },
    });
  }

  private cargarCiclos(): void {
    this.cargandoCiclos.set(true);
    this.error.set('');
    this.accionError.set(null);
    this.service.ciclos().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargandoCiclos.set(false)),
    ).subscribe({
      next: ciclos => {
        this.ciclos.set(ciclos);
        if (ciclos.length) {
          this.cicloSeleccionado.set(ciclos[0].id);
          this.cargarDashboard(ciclos[0].id);
          this.cargarCumplimientoFeedback(ciclos[0].id);
        }
      },
      error: error => {
        this.accionError.set('CICLOS');
        this.error.set(this.mensajeError(error, 'No fue posible cargar los ciclos.'));
      },
    });
  }

  private cargarResumenGeneral(): void {
    this.cargandoResumen.set(true);
    this.errorResumen.set('');
    this.service.resumenGeneral().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargandoResumen.set(false)),
    ).subscribe({
      next: resumen => {
        this.resumenGeneral.set(resumen);
        const temporadas = [...new Set(resumen.ciclosCerrados
          .map(ciclo => Number(ciclo.fechaInicio.slice(0, 4))))].sort((a, b) => b - a);
        if (!temporadas.includes(this.temporadaSeleccionada() ?? 0)) {
          this.temporadaSeleccionada.set(temporadas[0] ?? null);
        }
      },
      error: error => {
        this.resumenGeneral.set(null);
        this.errorResumen.set(this.mensajeError(error, 'No fue posible cargar el resumen general.'));
      },
    });
  }

  private cargarDashboard(cicloId: number): void {
    const sequence = ++this.requestSequence;
    this.cargando.set(true);
    this.error.set('');
    this.accionError.set(null);
    this.service.dashboard(cicloId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (sequence === this.requestSequence) this.cargando.set(false);
      }),
    ).subscribe({
      next: data => {
        if (sequence === this.requestSequence) this.dashboard.set(data);
      },
      error: error => {
        if (sequence !== this.requestSequence) return;
        this.dashboard.set(null);
        this.accionError.set('DASHBOARD');
        this.error.set(this.mensajeError(error, 'No fue posible cargar el dashboard del ciclo.'));
      },
    });
  }

  private cargarCumplimientoFeedback(cicloId: number): void {
    const sequence = ++this.complianceRequestSequence;
    this.cargandoCumplimiento.set(true);
    this.errorCumplimiento.set('');
    this.mentoriaService.cumplimientoFeedback(cicloId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (sequence === this.complianceRequestSequence) this.cargandoCumplimiento.set(false);
      }),
    ).subscribe({
      next: data => {
        if (sequence === this.complianceRequestSequence) this.cumplimientoFeedback.set(data);
      },
      error: error => {
        if (sequence !== this.complianceRequestSequence) return;
        this.cumplimientoFeedback.set(null);
        this.errorCumplimiento.set(this.mensajeError(error,
          'No fue posible cargar el cumplimiento semanal de feedback.'));
      },
    });
  }

  private nombrePersonaMentor(mentor: EncuentroMentorCumplimientoFeedback['mentor']): string {
    return [mentor.nombre, mentor.apellido].filter(Boolean).join(' ') || mentor.username;
  }

  private descargar(blob: Blob, nombre: string): void {
    const url = URL.createObjectURL(blob);
    const anchor = this.document.createElement('a');
    anchor.href = url;
    anchor.download = nombre;
    anchor.hidden = true;
    this.document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
      URL.revokeObjectURL(url);
    }
  }

  private nombreArchivo(ciclo: EncuentroCiclo, tipo: EncuentroTipoReporte): string {
    const cicloNombre = ciclo.nombre.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
    return `encuentro_poder_${cicloNombre || ciclo.id}_${tipo.toLowerCase()}.xlsx`;
  }

  private nombreArchivoPdf(contentDisposition: string | null, anio: number): string {
    const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(contentDisposition ?? '');
    if (encoded?.[1]) {
      try {
        return decodeURIComponent(encoded[1]);
      } catch {
        // Usa el nombre local si la cabecera no es válida.
      }
    }
    return `encuentro_poder_temporada_${anio}.pdf`;
  }

  private mensajeError(error: unknown, fallback: string): string {
    if (!(error instanceof HttpErrorResponse)) return fallback;
    return error.error && typeof error.error === 'object' && typeof error.error.message === 'string'
      ? error.error.message
      : fallback;
  }
}
