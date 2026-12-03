import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import { BautismoJornada, BautismoResultado } from '../../../core/models/bautismo.model';
import { BienvenidaInscripcion, BienvenidaReunion } from '../../../core/models/bienvenida.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { BienvenidaService } from '../../../core/services/bienvenida.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';

type FiltroBienvenida = 'TODOS' | 'PERFIL' | 'FUERA' | 'BAUTISMO' | 'PENDIENTES' | 'PRESENTES';

@Component({
  selector: 'app-bienvenida-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './bienvenida-admin.component.html',
  styleUrl: './bienvenida-admin.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BienvenidaAdminComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(BienvenidaService);
  private readonly bautismoService = inject(BautismoService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private loadSequence = 0;
  private qrSequence = 0;

  readonly form = this.fb.group({
    nombre: this.fb.nonNullable.control('', [Validators.required, Validators.minLength(3), Validators.maxLength(120)]),
    fecha: this.fb.nonNullable.control('', Validators.required),
    bautismoJornadaId: this.fb.control<number | null>(null, Validators.required),
  });
  readonly reuniones = signal<BienvenidaReunion[]>([]);
  readonly jornadasBautismo = signal<BautismoJornada[]>([]);
  readonly reunionSeleccionadaId = signal<number | null>(null);
  readonly inscripciones = signal<BienvenidaInscripcion[]>([]);
  readonly filtro = signal<FiltroBienvenida>('TODOS');
  readonly busqueda = signal('');
  readonly cargandoReuniones = signal(true);
  readonly cargandoInscripciones = signal(false);
  readonly creando = signal(false);
  readonly cerrando = signal(false);
  readonly vinculandoBautismo = signal(false);
  readonly asistenciasEnCurso = signal<ReadonlySet<number>>(new Set());
  readonly mensaje = signal('');
  readonly error = signal('');
  readonly copiado = signal(false);
  readonly generandoQr = signal(false);
  readonly qr = signal<{ nombre: string; url: string; imagen: string } | null>(null);

  readonly reunionSeleccionada = computed(() =>
    this.reuniones().find(reunion => reunion.id === this.reunionSeleccionadaId()) ?? null);
  readonly reunionTieneBautismos = computed(() => this.inscripciones().some(item => item.bautismo !== null));
  readonly jornadasBautismoDisponibles = computed(() =>
    this.jornadasBautismo().filter(jornada => !jornada.historica && jornada.estado === 'ABIERTO'));
  readonly urlPublica = computed(() => {
    const reunion = this.reunionSeleccionada();
    return reunion?.publicToken ? `${window.location.origin}/bienvenida/${reunion.publicToken}` : '';
  });
  readonly metricas = computed(() => {
    const lista = this.inscripciones();
    return {
      total: lista.length,
      perfil: lista.filter(item => !this.fueraDelPerfil(item)).length,
      fuera: lista.filter(item => this.fueraDelPerfil(item)).length,
      pendientes: lista.filter(item => !item.asistio).length,
      presentes: lista.filter(item => item.asistio).length,
      bautismo: lista.filter(item => item.deseaBautizarse).length,
    };
  });
  readonly inscripcionesFiltradas = computed(() => {
    const texto = this.busqueda().trim().toLocaleLowerCase('es');
    const filtro = this.filtro();
    return this.inscripciones().filter(item => {
      const coincide = !texto || `${item.nombre} ${item.apellido} ${item.telefono} ${item.invitadoPor} ${item.bautismo?.jornadaNombre ?? ''} ${item.bautismo?.red ?? ''}`
        .toLocaleLowerCase('es').includes(texto);
      if (!coincide) return false;
      if (filtro === 'PERFIL') return !this.fueraDelPerfil(item);
      if (filtro === 'FUERA') return this.fueraDelPerfil(item);
      if (filtro === 'BAUTISMO') return item.deseaBautizarse === true;
      if (filtro === 'PENDIENTES') return !item.asistio;
      if (filtro === 'PRESENTES') return item.asistio;
      return true;
    });
  });

  ngOnInit(): void {
    this.cargarReuniones();
    this.cargarJornadasBautismo();
  }

  crearReunion(): void {
    if (this.form.invalid || this.creando()) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    this.creando.set(true);
    this.limpiarMensajes();
    this.service.crearReunion({
      nombre: value.nombre.trim(),
      fecha: value.fecha,
      bautismoJornadaId: value.bautismoJornadaId!,
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.creando.set(false)),
    ).subscribe({
      next: reunion => {
        this.reuniones.update(lista => [reunion, ...lista]);
        this.form.reset();
        this.mensaje.set('Reunión creada. El enlace de inscripción ya está disponible.');
        this.seleccionarReunion(reunion.id);
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible crear la reunión.' })),
    });
  }

  vincularBautismo(bautismoJornadaId: number, select?: HTMLSelectElement): void {
    const reunion = this.reunionSeleccionada();
    if (!reunion || !bautismoJornadaId || reunion.bautismoJornadaId === bautismoJornadaId
        || this.vinculandoBautismo()) return;
    this.vinculandoBautismo.set(true);
    this.limpiarMensajes();
    this.service.vincularBautismo(reunion.id, bautismoJornadaId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.vinculandoBautismo.set(false)),
    ).subscribe({
      next: actualizada => {
        this.reuniones.update(lista => lista.map(item => item.id === actualizada.id ? actualizada : item));
        this.mensaje.set('Jornada de Bautismos vinculada a la reunión.');
      },
      error: error => {
        if (select) select.value = reunion.bautismoJornadaId?.toString() ?? '';
        this.error.set(this.errorMapper.message(error, {
          fallback: 'No fue posible vincular la jornada de Bautismos.',
        }));
      },
    });
  }

  seleccionarReunion(id: number): void {
    this.reunionSeleccionadaId.set(id);
    this.inscripciones.set([]);
    this.filtro.set('TODOS');
    this.busqueda.set('');
    this.copiado.set(false);
    this.qr.set(null);
    this.cargarInscripciones(id);
  }

  cerrarReunion(): void {
    const reunion = this.reunionSeleccionada();
    if (!reunion || reunion.estado === 'CERRADO' || this.cerrando()) return;
    if (!window.confirm(`¿Cerrar las inscripciones de ${reunion.nombre}?`)) return;
    this.cerrando.set(true);
    this.limpiarMensajes();
    this.service.cerrarReunion(reunion.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cerrando.set(false)),
    ).subscribe({
      next: () => {
        this.reuniones.update(lista => lista.map(item => item.id === reunion.id ? { ...item, estado: 'CERRADO' } : item));
        this.mensaje.set('Reunión cerrada. El enlace público ya no admite inscripciones.');
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cerrar la reunión.' })),
    });
  }

  actualizarAsistencia(inscripcion: BienvenidaInscripcion, asistio: boolean): void {
    if (this.asistenciasEnCurso().has(inscripcion.id) || inscripcion.asistio === asistio) return;
    this.asistenciasEnCurso.update(ids => new Set(ids).add(inscripcion.id));
    this.error.set('');
    this.service.actualizarAsistencia(inscripcion.id, asistio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.asistenciasEnCurso.update(ids => {
        const next = new Set(ids);
        next.delete(inscripcion.id);
        return next;
      })),
    ).subscribe({
      next: actualizada => this.inscripciones.update(lista => lista.map(item =>
        item.id === inscripcion.id ? actualizada : item)),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar la asistencia.' })),
    });
  }

  fueraDelPerfil(inscripcion: BienvenidaInscripcion): boolean {
    return !inscripcion.perfilObjetivo || !inscripcion.menosSeisMeses || inscripcion.bautizado;
  }

  etiquetaBautismo(resultado: BautismoResultado): string {
    if (resultado === 'BAUTIZADO') return 'Bautizado';
    if (resultado === 'NO_BAUTIZADO') return 'No bautizado';
    return 'Pendiente';
  }

  async copiarEnlace(): Promise<void> {
    const url = this.urlPublica();
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      this.copiado.set(true);
    } catch {
      this.error.set('No fue posible copiar el enlace. Puedes seleccionarlo manualmente.');
    }
  }

  async generarQr(): Promise<void> {
    const reunion = this.reunionSeleccionada();
    const url = this.urlPublica();
    if (!reunion || !url || this.generandoQr()) return;
    const sequence = ++this.qrSequence;
    this.generandoQr.set(true);
    this.error.set('');
    try {
      const { encode } = await import('uqr');
      const qr = encode(url, { border: 2, ecc: 'M' });
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 360;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas no disponible');
      const moduleSize = Math.max(1, Math.floor(canvas.width / qr.size));
      const offset = Math.floor((canvas.width - qr.size * moduleSize) / 2);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#000';
      qr.data.forEach((row, y) => row.forEach((dark, x) => {
        if (dark) context.fillRect(offset + x * moduleSize, offset + y * moduleSize, moduleSize, moduleSize);
      }));
      if (sequence === this.qrSequence && reunion.id === this.reunionSeleccionadaId()) {
        this.qr.set({ nombre: reunion.nombre, url, imagen: canvas.toDataURL('image/png') });
      }
    } catch {
      if (sequence === this.qrSequence) this.error.set('No fue posible generar el código QR.');
    } finally {
      if (sequence === this.qrSequence) this.generandoQr.set(false);
    }
  }

  descargarQr(): void {
    const codigo = this.qr();
    if (!codigo) return;
    const anchor = document.createElement('a');
    anchor.href = codigo.imagen;
    anchor.download = `qr-bienvenida-${codigo.nombre.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.png`;
    anchor.click();
  }

  cerrarQr(): void {
    this.qr.set(null);
  }

  private cargarReuniones(): void {
    this.cargandoReuniones.set(true);
    this.error.set('');
    this.service.reuniones().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargandoReuniones.set(false)),
    ).subscribe({
      next: reuniones => {
        this.reuniones.set(reuniones);
        const actual = reuniones.find(item => item.id === this.reunionSeleccionadaId());
        const seleccionada = actual ?? reuniones[0];
        if (seleccionada) this.seleccionarReunion(seleccionada.id);
        else {
          this.reunionSeleccionadaId.set(null);
          this.inscripciones.set([]);
        }
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las reuniones.' })),
    });
  }

  private cargarJornadasBautismo(): void {
    this.bautismoService.jornadas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: jornadas => this.jornadasBautismo.set(jornadas.filter(jornada => !jornada.historica)),
      error: error => this.error.set(this.errorMapper.message(error, {
        fallback: 'No fue posible cargar las jornadas de Bautismos.',
      })),
    });
  }

  private cargarInscripciones(reunionId: number): void {
    const sequence = ++this.loadSequence;
    this.cargandoInscripciones.set(true);
    this.error.set('');
    this.service.inscripciones(reunionId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => {
        if (sequence === this.loadSequence) this.cargandoInscripciones.set(false);
      }),
    ).subscribe({
      next: inscripciones => {
        if (sequence === this.loadSequence && reunionId === this.reunionSeleccionadaId()) this.inscripciones.set(inscripciones);
      },
      error: error => {
        if (sequence === this.loadSequence) this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar las inscripciones.' }));
      },
    });
  }

  private limpiarMensajes(): void {
    this.mensaje.set('');
    this.error.set('');
  }
}
