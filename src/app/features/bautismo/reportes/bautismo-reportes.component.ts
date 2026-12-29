import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, OnInit, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize } from 'rxjs';
import {
  BautismoReporte,
  BautismoReporteRed,
  BautismoReporteServidor,
  BautismoReporteTotales,
  BautismoJornada,
} from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';

const TOTALES_VACIOS: BautismoReporteTotales = {
  inscritos: 0,
  pendientes: 0,
  bautizados: 0,
  noBautizados: 0,
};

@Component({
  selector: 'app-bautismo-reportes',
  standalone: true,
  imports: [CommonModule],
  templateUrl: './bautismo-reportes.component.html',
  styleUrl: './bautismo-reportes.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BautismoReportesComponent implements OnInit {
  private readonly service = inject(BautismoService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);

  readonly reporte = signal<BautismoReporte | null>(null);
  readonly jornadas = signal<BautismoJornada[]>([]);
  readonly anioSeleccionado = signal<number | null>(null);
  readonly redSeleccionadaId = signal<number | null>(null);
  readonly cargando = signal(true);
  readonly exportando = signal(false);
  readonly exportandoBautizados = signal(false);
  readonly exportandoPdf = signal(false);
  readonly error = signal('');
  readonly errorExportacion = signal('');

  readonly anios = computed(() => this.reporte()?.anios ?? []);
  readonly ultimoProcesoCerrado = computed(() => this.jornadas()
    .filter(jornada => jornada.estado === 'CERRADO' && !jornada.historica)
    .sort((a, b) => (b.fecha ?? '').localeCompare(a.fecha ?? '') || b.id - a.id)[0] ?? null);
  readonly redes = computed(() => {
    const redes = new Map<number, string>();
    for (const anio of this.anios()) {
      for (const red of anio.redes) redes.set(red.redId, red.red);
    }
    return [...redes.entries()]
      .map(([id, nombre]) => ({ id, nombre }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  });
  readonly aniosAlcance = computed(() => {
    const seleccionado = this.anioSeleccionado();
    return this.anios().filter(item => seleccionado === null || item.anio === seleccionado);
  });
  readonly totales = computed(() => {
    const redId = this.redSeleccionadaId();
    return this.sumarTotales(this.aniosAlcance().map(anio =>
      redId === null ? anio.totales : anio.redes.find(red => red.redId === redId)?.totales ?? TOTALES_VACIOS));
  });
  readonly evolucion = computed(() => this.reporte()?.historico.evolucion ?? []);
  readonly maximo = computed(() => Math.max(1, ...this.evolucion().map(e => e.bautizados)));
  readonly indice = computed(() => this.evolucion().findIndex(e => e.anio === this.anioSeleccionado()));
  readonly anual = computed(() => this.evolucion()[this.indice()]);
  readonly matriz = computed(() => {
    const h = this.reporte()?.historico;
    if (!h) return [];
    return [...h.matriz.filter(r => r.pastoral),
      { redId: null, red:'Subtotal redes pastorales', cantidades:h.subtotalesPastorales, total:h.totalPastoral },
      ...h.matriz.filter(r => !r.pastoral)];
  });
  readonly formato = new Intl.NumberFormat('es-CL', { maximumFractionDigits: 2 });
  readonly servidoresPorRed = computed<BautismoReporteRed[]>(() => {
    const redSeleccionada = this.redSeleccionadaId();
    const redes = new Map<number, { red: string; servidores: Map<string, BautismoReporteServidor> }>();
    for (const anio of this.aniosAlcance()) {
      for (const red of anio.redes) {
        if (redSeleccionada !== null && red.redId !== redSeleccionada) continue;
        const grupo = redes.get(red.redId) ?? { red: red.red, servidores: new Map() };
        for (const servidor of red.servidoresGdc) {
          const clave = servidor.claveNormalizada ?? '';
          const actual = grupo.servidores.get(clave) ?? {
            ...servidor,
            totales: { ...TOTALES_VACIOS },
          };
          actual.totales = this.agregarTotales(actual.totales, servidor.totales);
          grupo.servidores.set(clave, actual);
        }
        redes.set(red.redId, grupo);
      }
    }
    return [...redes.entries()].map(([redId, grupo]) => ({
      redId,
      red: grupo.red,
      totales: this.sumarTotales([...grupo.servidores.values()].map(item => item.totales)),
      servidoresGdc: [...grupo.servidores.values()].sort((a, b) => {
        if (a.sinDato !== b.sinDato) return a.sinDato ? 1 : -1;
        return (a.servidorGdc ?? '').localeCompare(b.servidorGdc ?? '', 'es');
      }),
    })).sort((a, b) => a.red.localeCompare(b.red, 'es'));
  });

  ngOnInit(): void {
    this.cargarReporte();
    this.cargarJornadas();
  }

  seleccionarAnio(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.anioSeleccionado.set(value ? Number(value) : null);
    this.redSeleccionadaId.set(null);
  }

  seleccionarRed(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.redSeleccionadaId.set(value ? Number(value) : null);
  }

  cargarReporte(): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.reporte().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: reporte => {
        this.reporte.set(reporte);
        this.anioSeleccionado.set(reporte.historico.evolucion.at(-1)?.anio ?? null);
      },
      error: error => {
        this.reporte.set(null);
        this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar los reportes de Bautismos.' }));
      },
    });
  }

  cargarJornadas(): void {
    this.service.jornadas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: jornadas => {
        this.jornadas.set(jornadas);
      },
      error: error => this.errorExportacion.set(this.errorMapper.message(error, {
        fallback: 'No fue posible cargar las jornadas disponibles para el PDF.',
      })),
    });
  }

  exportarExcel(): void {
    if (this.exportando() || !this.reporte()) return;
    this.exportando.set(true);
    this.errorExportacion.set('');
    const anio = this.anioSeleccionado() ?? undefined;
    const redId = this.redSeleccionadaId() ?? undefined;
    this.service.exportarReporte(anio, redId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportando.set(false)),
    ).subscribe({
      next: respuesta => {
        if (!respuesta.body || respuesta.body.size === 0) {
          this.errorExportacion.set('El archivo Excel llegó vacío.');
          return;
        }
        const nombre = this.nombreArchivo(
          respuesta.headers.get('Content-Disposition'),
          `reporte_bautismos_${new Date().toISOString().slice(0, 10)}.xlsx`,
        );
        this.descargar(respuesta.body, nombre);
      },
      error: error => this.errorExportacion.set(this.errorMapper.message(error, {
        fallback: 'No fue posible generar el archivo Excel.',
      })),
    });
  }

  exportarBautizadosAnio(): void {
    const anio = this.anioSeleccionado();
    if (anio === null || this.exportandoBautizados()) return;
    this.exportandoBautizados.set(true);
    this.errorExportacion.set('');
    this.service.exportarBautizadosPorAnio(anio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportandoBautizados.set(false)),
    ).subscribe({
      next: respuesta => {
        if (!respuesta.body || respuesta.body.size === 0) {
          this.errorExportacion.set('El listado de bautizados llegó vacío.');
          return;
        }
        const nombre = this.nombreArchivo(
          respuesta.headers.get('Content-Disposition'),
          `bautizados_anio_${anio}.xlsx`,
        );
        this.descargar(respuesta.body, nombre);
      },
      error: error => this.errorExportacion.set(this.errorMapper.message(error, {
        fallback: 'No fue posible generar el listado anual de bautizados.',
      })),
    });
  }

  exportarPdf(institucional = false): void {
    const anio = this.anioSeleccionado();
    if (this.exportandoPdf() || (institucional ? !anio : !this.ultimoProcesoCerrado())) return;
    this.exportandoPdf.set(true);
    this.errorExportacion.set('');
    const archivo = institucional && anio ? this.service.informeInstitucional(anio) : this.service.exportarReportePdf();
    archivo.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportandoPdf.set(false)),
    ).subscribe({
      next: respuesta => {
        if (!respuesta.body || respuesta.body.size === 0) {
          this.errorExportacion.set('El archivo PDF llegó vacío.');
          return;
        }
        const nombre = this.nombreArchivo(
          respuesta.headers.get('Content-Disposition'),
          institucional ? `bautismos_historico_${anio}.pdf` : 'reporte_ultimo_bautismo.pdf',
        );
        this.descargar(respuesta.body, nombre);
      },
      error: error => this.errorExportacion.set(this.errorMapper.message(error, {
        fallback: 'No fue posible generar el reporte PDF.',
      })),
    });
  }

  private sumarTotales(totales: BautismoReporteTotales[]): BautismoReporteTotales {
    return totales.reduce((acumulado, actual) => this.agregarTotales(acumulado, actual), { ...TOTALES_VACIOS });
  }

  private agregarTotales(a: BautismoReporteTotales, b: BautismoReporteTotales): BautismoReporteTotales {
    return {
      inscritos: a.inscritos + b.inscritos,
      pendientes: a.pendientes + b.pendientes,
      bautizados: a.bautizados + b.bautizados,
      noBautizados: a.noBautizados + b.noBautizados,
    };
  }

  private nombreArchivo(contentDisposition: string | null, fallback: string): string {
    const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(contentDisposition ?? '');
    if (encoded?.[1]) {
      try {
        return decodeURIComponent(encoded[1]);
      } catch {
        // Usa el nombre seguro local si la cabecera no es válida.
      }
    }
    return fallback;
  }

  private descargar(blob: Blob, nombre: string): void {
    const urlApi = this.document.defaultView?.URL;
    if (!urlApi) {
      this.errorExportacion.set('El navegador no permitió descargar el archivo.');
      return;
    }
    const url = urlApi.createObjectURL(blob);
    const anchor = this.document.createElement('a');
    anchor.href = url;
    anchor.download = nombre;
    anchor.hidden = true;
    this.document.body.appendChild(anchor);
    try {
      anchor.click();
    } finally {
      anchor.remove();
      urlApi.revokeObjectURL(url);
    }
  }
}
