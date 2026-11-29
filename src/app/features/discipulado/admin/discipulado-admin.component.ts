import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { finalize } from 'rxjs';
import {
  DiscipuladorOpcion,
  DiscipuladoAsistencia,
  DiscipuladoCiclo,
  DiscipuladoDashboard,
  DiscipuladoLeccion,
  DiscipuladoParticipante,
} from '../../../core/models/discipulado.model';
import { Comuna } from '../../../core/models/consolidado.model';
import { ComunaService } from '../../../core/services/comuna.service';
import { DiscipuladoService } from '../../../core/services/discipulado.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { TelefonoChilenoValidator } from '../../../shared/validators/telefono-chileno.validator';

export const fechasLeccionesCronologicas: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const rows = control.value as Array<{ fecha?: string }> | null;
  if (!Array.isArray(rows) || rows.some(row => !row.fecha)) return null;
  return rows.every((row, index) => index === 0 || row.fecha! > rows[index - 1].fecha!)
    ? null
    : { fechasNoCronologicas: true };
};

const textoNoVacio: ValidatorFn = control =>
  typeof control.value === 'string' && control.value.trim() ? null : { required: true };

const nombreCompleto: ValidatorFn = control =>
  typeof control.value === 'string' && /\S+\s+\S+/.test(control.value.trim()) ? null : { nombreCompleto: true };

@Component({
  selector: 'app-discipulado-admin',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './discipulado-admin.component.html',
  styleUrl: '../discipulado.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DiscipuladoAdminComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(DiscipuladoService);
  private readonly comunaService = inject(ComunaService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private copyTimer?: ReturnType<typeof setTimeout>;
  private dashboardSequence = 0;

  readonly cicloForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    lecciones: this.fb.nonNullable.array(
      Array.from({ length: 12 }, (_, index) => this.fb.nonNullable.group({
        nombre: [`Lección ${index + 1}`, [Validators.required, Validators.maxLength(120), textoNoVacio]],
        fecha: ['', Validators.required],
      })),
      { validators: fechasLeccionesCronologicas },
    ),
  });
  readonly excepcionalForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120)]],
    apellido: ['', [Validators.required, Validators.maxLength(120)]],
    telefono: ['', [Validators.required, TelefonoChilenoValidator.validarConCodigoPais()]],
    comuna: ['', Validators.required],
    liderGdc: ['', [Validators.required, Validators.maxLength(180), nombreCompleto]],
    motivo: ['', [Validators.required, Validators.maxLength(1000), textoNoVacio]],
  });
  readonly leccionForm = this.fb.nonNullable.group({
    nombre: ['', [Validators.required, Validators.maxLength(120), textoNoVacio]],
    fecha: ['', Validators.required],
  });

  readonly ciclos = signal<DiscipuladoCiclo[]>([]);
  readonly cicloId = signal<number | null>(null);
  readonly dashboard = signal<DiscipuladoDashboard | null>(null);
  readonly discipuladores = signal<DiscipuladorOpcion[]>([]);
  readonly comunas = signal<{ provincia: string; items: Comuna[] }[]>([]);
  readonly busqueda = signal('');
  readonly filtroEstado = signal<'TODOS' | 'COMPLETO' | 'PENDIENTE'>('TODOS');
  readonly mostrarCreacion = signal(false);
  readonly mostrarExcepcional = signal(false);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly cerrando = signal(false);
  readonly mutando = signal<ReadonlySet<string>>(new Set());
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly qr = signal<{ titulo: string; url: string; imagen: string } | null>(null);
  readonly editandoLeccionId = signal<number | null>(null);

  readonly participantesFiltrados = computed(() => {
    const termino = this.normalizar(this.busqueda());
    const estado = this.filtroEstado();
    return (this.dashboard()?.participantes ?? []).filter(participante =>
      (estado === 'TODOS' || participante.progreso.estado === estado)
      && (!termino || this.normalizar(`${this.nombreParticipante(participante)} ${participante.telefono} ${participante.comuna} ${participante.liderGdc}`).includes(termino)),
    );
  });

  get leccionesForm(): FormArray {
    return this.cicloForm.controls.lecciones;
  }

  ngOnInit(): void {
    this.destroyRef.onDestroy(() => this.copyTimer && clearTimeout(this.copyTimer));
    this.cargarCatalogos();
  }

  cargarCatalogos(seleccionarId?: number): void {
    this.cargando.set(true);
    this.error.set('');
    this.service.ciclos().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: ciclos => {
        this.ciclos.set(ciclos);
        const id = seleccionarId ?? this.cicloId() ?? ciclos.find(ciclo => ciclo.estado === 'ABIERTO')?.id ?? ciclos[0]?.id ?? null;
        this.cicloId.set(id);
        if (id) this.cargarDashboard();
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar los ciclos.' })),
    });
    this.service.discipuladores().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: opciones => this.discipuladores.set(opciones),
      error: () => this.error.set('No fue posible cargar la lista de discipuladores.'),
    });
    this.comunaService.listarTodas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: comunas => {
        const grupos = new Map<string, Comuna[]>();
        for (const comuna of comunas) grupos.set(comuna.provincia, [...(grupos.get(comuna.provincia) ?? []), comuna]);
        this.comunas.set([...grupos].map(([provincia, items]) => ({ provincia, items })).sort((a, b) => a.provincia.localeCompare(b.provincia, 'es')));
      },
      error: () => this.error.set('No fue posible cargar el catálogo de comunas.'),
    });
  }

  seleccionarCiclo(event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    this.dashboardSequence++;
    this.cicloId.set(value ? Number(value) : null);
    this.dashboard.set(null);
    this.busqueda.set('');
    if (value) this.cargarDashboard();
    else this.cargando.set(false);
  }

  cargarDashboard(): void {
    const id = this.cicloId();
    if (!id) return;
    const sequence = ++this.dashboardSequence;
    this.cargando.set(true);
    this.error.set('');
    this.service.dashboard(id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => { if (sequence === this.dashboardSequence) this.cargando.set(false); }),
    ).subscribe({
      next: dashboard => { if (sequence === this.dashboardSequence) this.dashboard.set(dashboard); },
      error: error => {
        if (sequence === this.dashboardSequence) {
          this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar el ciclo.' }));
        }
      },
    });
  }

  iniciarEdicionLeccion(leccion: DiscipuladoLeccion): void {
    this.editandoLeccionId.set(leccion.id);
    this.leccionForm.setValue({ nombre: leccion.nombre, fecha: leccion.fecha });
  }

  cancelarEdicionLeccion(): void {
    this.editandoLeccionId.set(null);
    this.leccionForm.reset();
  }

  guardarLeccion(leccion: DiscipuladoLeccion): void {
    const cicloId = this.cicloId();
    if (!cicloId || this.leccionForm.invalid) {
      this.leccionForm.markAllAsTouched();
      return;
    }
    const key = `leccion:${leccion.id}`;
    if (this.mutando().has(key)) return;
    this.iniciarMutacion(key);
    const value = this.leccionForm.getRawValue();
    this.service.editarLeccion(cicloId, leccion.id, { nombre: value.nombre.trim(), fecha: value.fecha }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.terminarMutacion(key)),
    ).subscribe({
      next: () => {
        this.cancelarEdicionLeccion();
        this.mensaje.set(`Lección ${leccion.orden} actualizada correctamente.`);
        this.cargarDashboard();
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar la lección.' })),
    });
  }

  crearCiclo(): void {
    if (this.cicloForm.invalid || this.guardando()) {
      this.cicloForm.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    const value = this.cicloForm.getRawValue();
    this.service.crearCiclo({
      nombre: value.nombre.trim(),
      lecciones: value.lecciones.map((leccion, index) => ({ orden: index + 1, nombre: leccion.nombre.trim(), fecha: leccion.fecha })),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: ciclo => {
        this.mostrarCreacion.set(false);
        this.mensaje.set(`Ciclo ${ciclo.nombre} creado correctamente.`);
        this.cargarCatalogos(ciclo.id);
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible crear el ciclo.' })),
    });
  }

  cerrarCiclo(): void {
    const data = this.dashboard();
    if (!data || data.ciclo.estado === 'CERRADO' || this.cerrando()) return;
    if (!window.confirm(`¿Cerrar el ciclo ${data.ciclo.nombre}? Esta acción detendrá nuevas inscripciones.`)) return;
    this.cerrando.set(true);
    this.error.set('');
    this.service.cerrarCiclo(data.ciclo.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cerrando.set(false)),
    ).subscribe({
      next: () => { this.mensaje.set('Ciclo cerrado correctamente.'); this.cargarCatalogos(data.ciclo.id); },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cerrar el ciclo.' })),
    });
  }

  inscribirExcepcional(): void {
    const cicloId = this.cicloId();
    if (!cicloId || this.excepcionalForm.invalid || this.guardando()) {
      this.excepcionalForm.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.error.set('');
    const value = this.excepcionalForm.getRawValue();
    this.service.inscribirExcepcional(cicloId, { ...value, motivo: value.motivo.trim() }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: () => {
        this.excepcionalForm.reset();
        this.mostrarExcepcional.set(false);
        this.mensaje.set('Inscripción excepcional registrada con su motivo.');
        this.cargarDashboard();
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible registrar la inscripción excepcional.' })),
    });
  }

  cambiarAsistencia(participante: DiscipuladoParticipante, asistencia: DiscipuladoAsistencia): void {
    if (!asistencia.puedeModificar) return;
    const key = `asistencia:${participante.id}:${asistencia.leccionId}`;
    if (this.mutando().has(key)) return;
    this.iniciarMutacion(key);
    this.service.actualizarAsistencia(participante.id, asistencia.leccionId, !asistencia.asistio).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.terminarMutacion(key)),
    ).subscribe({
      next: () => this.cargarDashboard(),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar la asistencia.' })),
    });
  }

  asignar(participante: DiscipuladoParticipante, event: Event): void {
    const raw = (event.target as HTMLSelectElement).value;
    const discipuladorId = raw ? Number(raw) : null;
    const key = `asignacion:${participante.id}`;
    if (this.mutando().has(key)) return;
    this.iniciarMutacion(key);
    this.service.asignarDiscipulador(participante.id, discipuladorId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.terminarMutacion(key)),
    ).subscribe({
      next: () => this.cargarDashboard(),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible actualizar el discipulador.' })),
    });
  }

  async copiarInscripcion(): Promise<void> {
    const ciclo = this.dashboard()?.ciclo;
    if (!ciclo) return;
    await this.copiar(`${window.location.origin}/inscripcion-discipulado/${ciclo.publicToken}`, 'Enlace de inscripción copiado.');
  }

  async copiarAsistencia(leccion: DiscipuladoLeccion): Promise<void> {
    await this.copiar(`${window.location.origin}/asistencia-discipulado/${leccion.publicToken}`, `Enlace de ${leccion.nombre} copiado.`);
  }

  generarQrInscripcion(): void {
    const ciclo = this.dashboard()?.ciclo;
    if (ciclo) void this.generarQr(`Inscripción · ${ciclo.nombre}`, `${window.location.origin}/inscripcion-discipulado/${ciclo.publicToken}`);
  }

  generarQrLeccion(leccion: DiscipuladoLeccion): void {
    void this.generarQr(`${leccion.orden}. ${leccion.nombre}`, `${window.location.origin}/asistencia-discipulado/${leccion.publicToken}`);
  }

  descargarQr(): void {
    const qr = this.qr();
    if (!qr) return;
    const anchor = document.createElement('a');
    anchor.href = qr.imagen;
    anchor.download = `qr-${qr.titulo.toLocaleLowerCase('es').replace(/[^a-z0-9]+/g, '-')}.png`;
    anchor.click();
  }

  mutandoClave(clave: string): boolean {
    return this.mutando().has(clave);
  }

  presentes(leccionId: number): number {
    return this.dashboard()?.lecciones.find(item => item.leccionId === leccionId)?.presentes ?? 0;
  }

  progreso(participante: DiscipuladoParticipante): number {
    return Math.min(12, Math.max(0, participante.progreso.leccionesCompletadas));
  }

  nombreParticipante(participante: DiscipuladoParticipante): string {
    return `${participante.nombre} ${participante.apellido}`.trim();
  }

  nombreDiscipulador(discipulador: DiscipuladorOpcion): string {
    return `${discipulador.nombre ?? ''} ${discipulador.apellido ?? ''}`.trim() || discipulador.username;
  }

  telefonoHref(telefono: string): string {
    return `tel:+${telefono.replace(/\D/g, '').replace(/^56/, '56')}`;
  }

  private iniciarMutacion(key: string): void {
    this.error.set('');
    this.mutando.update(actual => new Set(actual).add(key));
  }

  private terminarMutacion(key: string): void {
    this.mutando.update(actual => { const siguiente = new Set(actual); siguiente.delete(key); return siguiente; });
  }

  private async copiar(url: string, mensaje: string): Promise<void> {
    try {
      await navigator.clipboard.writeText(url);
      this.mensaje.set(mensaje);
      if (this.copyTimer) clearTimeout(this.copyTimer);
      this.copyTimer = setTimeout(() => this.mensaje.set(''), 3500);
    } catch {
      this.error.set('No fue posible copiar el enlace. Revisa los permisos del navegador.');
    }
  }

  private async generarQr(titulo: string, url: string): Promise<void> {
    try {
      const { encode } = await import('uqr');
      const codigo = encode(url, { border: 2, ecc: 'M' });
      const canvas = document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 360;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas no disponible');
      const size = Math.max(1, Math.floor(canvas.width / codigo.size));
      const offset = Math.floor((canvas.width - codigo.size * size) / 2);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#000';
      codigo.data.forEach((row, y) => row.forEach((dark, x) => { if (dark) context.fillRect(offset + x * size, offset + y * size, size, size); }));
      this.qr.set({ titulo, url, imagen: canvas.toDataURL('image/png') });
    } catch {
      this.error.set('No fue posible generar el código QR.');
    }
  }

  private normalizar(value: string): string {
    return value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es');
  }
}
