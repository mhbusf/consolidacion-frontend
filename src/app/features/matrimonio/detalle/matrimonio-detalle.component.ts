import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, OnDestroy, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormArray, FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { finalize, forkJoin, Observable, switchMap } from 'rxjs';
import {
  MatrimonioAsistencia,
  MatrimonioCiclo,
  MatrimonioFinanzas,
  MatrimonioInscripcion,
  MatrimonioMedioPago,
  MatrimonioMovimiento,
  MatrimonioTipoMovimiento,
} from '../../../core/models/matrimonio.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { fechasMatrimonioCronologicas } from '../portal/matrimonio-portal.component';
import {
  enteroMatrimonio,
  MAX_CANTIDAD_MATRIMONIO,
  MAX_MONTO_MATRIMONIO,
  textoMatrimonioNoVacio,
} from '../matrimonio.validators';

type Seccion = 'parejas' | 'asistencia' | 'finanzas' | 'historial' | 'configuracion';
type TipoArchivo = 'pago' | 'ofrenda' | 'gasto' | 'correccion';

@Component({
  selector: 'app-matrimonio-detalle',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './matrimonio-detalle.component.html',
  styleUrl: '../matrimonio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatrimonioDetalleComponent implements OnInit, OnDestroy {
  private readonly fb = inject(FormBuilder);
  private readonly route = inject(ActivatedRoute);
  private readonly service = inject(MatrimonioService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly cicloId = Number(this.route.snapshot.paramMap.get('id'));

  readonly ciclo = signal<MatrimonioCiclo | null>(null);
  readonly inscripciones = signal<MatrimonioInscripcion[]>([]);
  readonly asistencias = signal<MatrimonioAsistencia[]>([]);
  readonly finanzas = signal<MatrimonioFinanzas | null>(null);
  readonly seccion = signal<Seccion>('parejas');
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly mutando = signal('');
  readonly error = signal('');
  readonly mensaje = signal('');
  readonly comprobante = signal<{ id: number; url: string } | null>(null);
  readonly qr = signal<{ nombre: string; fecha: string; url: string; imagen: string } | null>(null);
  readonly generandoQr = signal<number | null>(null);
  readonly corrigiendo = signal<MatrimonioMovimiento | null>(null);
  readonly qrCopiado = signal<number | null>(null);

  readonly stockForm = this.fb.nonNullable.group({ cantidad: [1, [Validators.required, enteroMatrimonio(1, MAX_CANTIDAD_MATRIMONIO)]] });
  readonly ventaForm = this.fb.nonNullable.group({
    inscripcionId: [0, [Validators.required, Validators.min(1)]],
    cantidad: [1, [Validators.required, enteroMatrimonio(1, MAX_CANTIDAD_MATRIMONIO)]],
    precioUnitario: [0, [Validators.required, enteroMatrimonio(1, MAX_MONTO_MATRIMONIO)]],
  });
  readonly pagoForm = this.fb.nonNullable.group({
    inscripcionId: [0, [Validators.required, Validators.min(1)]],
    monto: [0, [Validators.required, enteroMatrimonio(1, MAX_MONTO_MATRIMONIO)]],
    medioPago: ['TRANSFERENCIA' as MatrimonioMedioPago, Validators.required],
  });
  readonly ofrendaForm = this.fb.nonNullable.group({
    claseId: [0, [Validators.required, Validators.min(1)]],
    efectivo: [0, [Validators.required, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)]],
    transferencia: [0, [Validators.required, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)]],
  });
  readonly gastoForm = this.fb.nonNullable.group({
    concepto: ['', [Validators.required, Validators.maxLength(300), textoMatrimonioNoVacio]],
    fecha: ['', Validators.required],
    monto: [0, [Validators.required, enteroMatrimonio(1, MAX_MONTO_MATRIMONIO)]],
    medioPago: ['TRANSFERENCIA' as MatrimonioMedioPago, Validators.required],
  });
  readonly correccionForm = this.fb.nonNullable.group({
    motivo: ['', [Validators.required, Validators.maxLength(500), textoMatrimonioNoVacio]],
    inscripcionId: [0], cantidad: [0, enteroMatrimonio(0, MAX_CANTIDAD_MATRIMONIO)], precioUnitario: [0, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)], monto: [0, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)],
    medioPago: ['TRANSFERENCIA' as MatrimonioMedioPago], claseId: [0],
    efectivo: [0, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)], transferencia: [0, enteroMatrimonio(0, MAX_MONTO_MATRIMONIO)], concepto: ['', textoMatrimonioNoVacio], fecha: [''],
  });
  readonly clasesForm = this.fb.nonNullable.group({
    clases: this.fb.nonNullable.array([], fechasMatrimonioCronologicas),
  });
  readonly archivos = signal<Partial<Record<TipoArchivo, File>>>({});

  readonly asistenciasActivas = computed(() => {
    const ids = new Set<string>();
    for (const asistencia of this.asistencias()) {
      if (!asistencia.anulada) ids.add(`${asistencia.inscripcionId}:${asistencia.claseId}`);
    }
    return ids;
  });
  readonly cicloAbierto = computed(() => this.ciclo()?.estado === 'ABIERTO');
  readonly ofrendasPorClase = computed(() => (this.ciclo()?.clases ?? []).map(clase => {
    const movimientos = (this.finanzas()?.movimientos ?? []).filter(item => item.tipo === 'OFRENDA' && item.claseId === clase.id && !item.anulado);
    return {
      clase,
      efectivo: movimientos.reduce((total, item) => total + (item.montoEfectivo ?? 0), 0),
      transferencia: movimientos.reduce((total, item) => total + (item.montoTransferencia ?? 0), 0),
    };
  }));

  get clasesEditor(): FormArray {
    return this.clasesForm.controls.clases;
  }

  ngOnInit(): void {
    if (!Number.isInteger(this.cicloId) || this.cicloId < 1) {
      this.cargando.set(false);
      this.error.set('El ciclo solicitado no es válido.');
      return;
    }
    this.cargar();
  }

  ngOnDestroy(): void {
    this.revocarComprobante();
  }

  seleccionar(seccion: Seccion): void {
    this.seccion.set(seccion);
  }

  nombrePareja(inscripcionId: number | null): string {
    const item = this.inscripciones().find(inscripcion => inscripcion.id === inscripcionId);
    return item ? `${item.nombreEl} y ${item.nombreElla}` : 'Sin pareja';
  }

  nombreClase(claseId: number | null): string {
    return this.ciclo()?.clases.find(clase => clase.id === claseId)?.nombre ?? 'Sin clase';
  }

  tieneAsistencia(inscripcionId: number, claseId: number): boolean {
    return this.asistenciasActivas().has(`${inscripcionId}:${claseId}`);
  }

  cambiarAsistencia(inscripcionId: number, claseId: number): void {
    const presente = this.tieneAsistencia(inscripcionId, claseId);
    const motivo = presente ? window.prompt('Motivo para retirar esta asistencia:') : null;
    if (presente && !motivo?.trim()) return;
    const key = `asistencia:${inscripcionId}:${claseId}`;
    if (this.mutando()) return;
    this.mutando.set(key);
    this.limpiarMensajes();
    this.service.cambiarAsistencia(inscripcionId, claseId, !presente, motivo?.trim() ?? null).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.mutando.set('')),
    ).subscribe({
      next: asistencia => {
        this.asistencias.update(items => items.some(item => item.id === asistencia.id)
          ? items.map(item => item.id === asistencia.id ? asistencia : item)
          : [...items, asistencia]);
        this.mensaje.set(presente ? 'Asistencia retirada con su motivo.' : 'Asistencia manual registrada.');
      },
      error: error => this.mostrarError(error, 'No fue posible actualizar la asistencia.'),
    });
  }

  async copiarQr(claseId: number): Promise<void> {
    const clase = this.ciclo()?.clases.find(item => item.id === claseId);
    if (!clase) return;
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/asistencia-matrimonio/${clase.qrToken}`);
      this.qrCopiado.set(claseId);
    } catch {
      this.error.set('No fue posible copiar el enlace QR.');
    }
  }

  async generarQr(claseId: number): Promise<void> {
    const clase = this.ciclo()?.clases.find(item => item.id === claseId);
    if (!clase || this.generandoQr() !== null) return;
    const url = `${window.location.origin}/asistencia-matrimonio/${clase.qrToken}`;
    this.generandoQr.set(claseId);
    this.error.set('');
    try {
      const { encode } = await import('uqr');
      const codigo = encode(url, { border: 2, ecc: 'M' });
      const canvas = this.document.createElement('canvas');
      canvas.width = 360;
      canvas.height = 360;
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas no disponible');
      const size = Math.max(1, Math.floor(canvas.width / codigo.size));
      const offset = Math.floor((canvas.width - codigo.size * size) / 2);
      context.fillStyle = '#fff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#000';
      codigo.data.forEach((row, y) => row.forEach((dark, x) => {
        if (dark) context.fillRect(offset + x * size, offset + y * size, size, size);
      }));
      this.qr.set({ nombre: clase.nombre, fecha: clase.fecha, url, imagen: canvas.toDataURL('image/png') });
    } catch {
      this.error.set('No fue posible generar el código QR.');
    } finally {
      this.generandoQr.set(null);
    }
  }

  cerrarQr(): void {
    this.qr.set(null);
  }

  descargarQr(): void {
    const codigo = this.qr();
    if (!codigo) return;
    this.descargarUrl(codigo.imagen, `qr-matrimonio-${codigo.nombre.toLowerCase().replaceAll(' ', '-')}.png`);
  }

  registrarStock(): void {
    if (this.stockForm.invalid) return this.stockForm.markAllAsTouched();
    this.ejecutar('stock', this.service.registrarStock(this.cicloId, this.stockForm.getRawValue().cantidad), () => this.stockForm.reset({ cantidad: 1 }));
  }

  registrarVenta(): void {
    if (this.ventaForm.invalid) return this.ventaForm.markAllAsTouched();
    if (this.ventaForm.getRawValue().cantidad > (this.finanzas()?.stockDisponible ?? 0)) {
      this.error.set('La cantidad vendida supera el stock disponible.');
      return;
    }
    this.ejecutar('venta', this.service.registrarVenta(this.cicloId, this.ventaForm.getRawValue()), () => this.ventaForm.reset({ inscripcionId: 0, cantidad: 1, precioUnitario: 0 }));
  }

  registrarPago(): void {
    if (this.pagoForm.invalid) return this.pagoForm.markAllAsTouched();
    const value = this.pagoForm.getRawValue();
    const saldo = this.finanzas()?.deudas.find(deuda => deuda.inscripcionId === value.inscripcionId)?.saldo ?? 0;
    if (value.monto > saldo) {
      this.error.set('El pago supera el saldo pendiente de la pareja.');
      return;
    }
    this.ejecutar('pago', this.service.registrarPago(this.cicloId, value, this.archivo('pago')), () => {
      this.pagoForm.reset({ inscripcionId: 0, monto: 0, medioPago: 'TRANSFERENCIA' });
      this.quitarArchivo('pago');
    });
  }

  registrarOfrenda(): void {
    const value = this.ofrendaForm.getRawValue();
    if (this.ofrendaForm.invalid || value.efectivo + value.transferencia < 1) {
      this.ofrendaForm.markAllAsTouched();
      this.error.set('La ofrenda total debe ser mayor que cero.');
      return;
    }
    if (this.ofrendaRegistrada(value.claseId)) {
      this.error.set('La clase ya tiene una ofrenda. Corrige el movimiento existente si necesitas cambiarla.');
      return;
    }
    this.ejecutar('ofrenda', this.service.registrarOfrenda(this.cicloId, value, this.archivo('ofrenda')), () => {
      this.ofrendaForm.reset({ claseId: 0, efectivo: 0, transferencia: 0 });
      this.quitarArchivo('ofrenda');
    });
  }

  registrarGasto(): void {
    if (this.gastoForm.invalid) return this.gastoForm.markAllAsTouched();
    const value = this.gastoForm.getRawValue();
    this.ejecutar('gasto', this.service.registrarGasto(this.cicloId, { ...value, concepto: value.concepto.trim() }, this.archivo('gasto')), () => {
      this.gastoForm.reset({ concepto: '', fecha: '', monto: 0, medioPago: 'TRANSFERENCIA' });
      this.quitarArchivo('gasto');
    });
  }

  seleccionarArchivo(tipo: TipoArchivo, event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    this.quitarArchivo(tipo);
    if (file && (!['image/jpeg', 'image/png'].includes(file.type) || file.size > 10_000_000)) {
      this.error.set('El comprobante debe ser una imagen JPG o PNG de máximo 10 MB.');
      input.value = '';
      return;
    }
    if (file) this.archivos.update(archivos => ({ ...archivos, [tipo]: file }));
    input.value = '';
  }

  archivo(tipo: TipoArchivo): File | undefined {
    return this.archivos()[tipo];
  }

  quitarArchivo(tipo: TipoArchivo): void {
    this.archivos.update(archivos => {
      const actualizados = { ...archivos };
      delete actualizados[tipo];
      return actualizados;
    });
  }

  iniciarCorreccion(item: MatrimonioMovimiento): void {
    this.corrigiendo.set(item);
    this.quitarArchivo('correccion');
    this.correccionForm.reset({
      motivo: '', inscripcionId: item.inscripcionId ?? 0, cantidad: item.cantidad ?? 0,
      precioUnitario: item.precioUnitario ?? 0, monto: item.monto ?? 0,
      medioPago: item.medioPago ?? 'TRANSFERENCIA', claseId: item.claseId ?? 0,
      efectivo: item.montoEfectivo ?? 0, transferencia: item.montoTransferencia ?? 0,
      concepto: item.concepto ?? '', fecha: item.fecha ?? '',
    });
  }

  guardarCorreccion(): void {
    const item = this.corrigiendo();
    const value = this.correccionForm.getRawValue();
    if (!item || !value.motivo.trim() || !this.correccionValida(item.tipo, value)) {
      this.correccionForm.markAllAsTouched();
      this.error.set('Completa el motivo y todos los datos válidos del reemplazo.');
      return;
    }
    let request: Observable<MatrimonioMovimiento>;
    if (item.tipo === 'STOCK_ENTRADA') request = this.service.corregirStock(item.id, { motivo: value.motivo.trim(), cantidad: value.cantidad });
    else if (item.tipo === 'VENTA_LIBRO') request = this.service.corregirVenta(item.id, { motivo: value.motivo.trim(), inscripcionId: value.inscripcionId, cantidad: value.cantidad, precioUnitario: value.precioUnitario });
    else if (item.tipo === 'PAGO_LIBRO') request = this.service.corregirPago(item.id, { motivo: value.motivo.trim(), inscripcionId: value.inscripcionId, monto: value.monto, medioPago: value.medioPago }, this.archivo('correccion'));
    else if (item.tipo === 'OFRENDA') request = this.service.corregirOfrenda(item.id, { motivo: value.motivo.trim(), claseId: value.claseId, efectivo: value.efectivo, transferencia: value.transferencia }, this.archivo('correccion'));
    else request = this.service.corregirGasto(item.id, { motivo: value.motivo.trim(), concepto: value.concepto.trim(), fecha: value.fecha, monto: value.monto, medioPago: value.medioPago }, this.archivo('correccion'));
    this.ejecutar('correccion', request, () => {
      this.corrigiendo.set(null);
      this.quitarArchivo('correccion');
      this.mensaje.set('Movimiento anulado y reemplazado correctamente.');
    });
  }

  verComprobante(id: number): void {
    this.guardando.set(true);
    this.service.comprobante(id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: response => {
        if (!response.body?.size) return this.error.set('El comprobante llegó vacío.');
        this.revocarComprobante();
        const url = this.document.defaultView?.URL.createObjectURL(response.body);
        if (url) this.comprobante.set({ id, url });
      },
      error: error => this.mostrarError(error, 'No fue posible abrir el comprobante.'),
    });
  }

  descargarComprobante(): void {
    const actual = this.comprobante();
    if (actual) this.descargarUrl(actual.url, `comprobante-${actual.id}.jpg`);
  }

  cerrarComprobante(): void {
    this.revocarComprobante();
  }

  descargarReporte(): void {
    this.guardando.set(true);
    this.service.reporte(this.cicloId).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: response => {
        if (!response.body?.size) return this.error.set('El reporte PDF llegó vacío.');
        const url = this.document.defaultView?.URL.createObjectURL(response.body);
        if (!url) return;
        this.descargarUrl(url, `fundamentos-matrimonio-ciclo-${this.cicloId}.pdf`);
        setTimeout(() => this.document.defaultView?.URL.revokeObjectURL(url), 1_000);
      },
      error: error => this.mostrarError(error, 'No fue posible descargar el reporte.'),
    });
  }

  agregarClaseEditor(): void {
    if (this.clasesEditor.length >= 9) return;
    this.clasesEditor.push(this.fb.nonNullable.group({ nombre: [`Clase ${this.clasesEditor.length + 1}`, [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]], fecha: ['', Validators.required] }));
  }

  quitarClaseEditor(): void {
    if (this.clasesEditor.length) this.clasesEditor.removeAt(this.clasesEditor.length - 1);
  }

  guardarClases(): void {
    if (this.clasesEditor.invalid || this.guardando()) {
      this.clasesEditor.markAllAsTouched();
      return;
    }
    const clases = (this.clasesEditor.getRawValue() as Array<{ nombre: string; fecha: string }>).map((clase, index) => ({
      ...clase,
      nombre: clase.nombre.trim(),
      orden: index + 1,
    }));
    this.guardando.set(true);
    this.limpiarMensajes();
    this.service.reemplazarClases(this.cicloId, clases).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: ciclo => { this.ciclo.set(ciclo); this.prepararClases(ciclo); this.mensaje.set('Clases actualizadas.'); },
      error: error => this.mostrarError(error, 'No fue posible actualizar las clases.'),
    });
  }

  moneda(value: number | null | undefined): string {
    return new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP', maximumFractionDigits: 0 }).format(value ?? 0);
  }

  fecha(value: string | null | undefined, conHora = false): string {
    if (!value) return 'Sin fecha';
    const date = new Date(value.length === 10 ? `${value}T12:00:00` : value);
    return new Intl.DateTimeFormat('es-CL', conHora
      ? { dateStyle: 'short', timeStyle: 'short' }
      : { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
  }

  etiquetaTipo(tipo: MatrimonioTipoMovimiento): string {
    return ({ STOCK_ENTRADA: 'Entrada de stock', VENTA_LIBRO: 'Venta de libros', PAGO_LIBRO: 'Pago de libros', OFRENDA: 'Ofrenda', GASTO: 'Gasto' })[tipo];
  }

  detalleMovimiento(item: MatrimonioMovimiento): string {
    if (item.tipo === 'STOCK_ENTRADA') return `${item.cantidad} libro(s)`;
    if (item.tipo === 'VENTA_LIBRO') return `${item.cantidad} × ${this.moneda(item.precioUnitario)} · ${this.nombrePareja(item.inscripcionId)}`;
    if (item.tipo === 'PAGO_LIBRO') return `${this.moneda(item.monto)} · ${this.nombrePareja(item.inscripcionId)} · ${item.medioPago}`;
    if (item.tipo === 'OFRENDA') return `${this.nombreClase(item.claseId)} · efectivo ${this.moneda(item.montoEfectivo)} · transferencia ${this.moneda(item.montoTransferencia)}`;
    return `${item.concepto} · ${this.moneda(item.monto)} · ${this.fecha(item.fecha)}`;
  }

  ofrendaRegistrada(claseId: number): boolean {
    return (this.finanzas()?.movimientos ?? []).some(item =>
      item.tipo === 'OFRENDA' && item.claseId === claseId && !item.anulado);
  }

  telefonoHref(telefono: string): string {
    return `tel:+${telefono.replace(/\D/g, '')}`;
  }

  private cargar(): void {
    this.cargando.set(true);
    this.limpiarMensajes();
    this.service.ciclos().pipe(
      switchMap(ciclos => {
        const ciclo = ciclos.find(item => item.id === this.cicloId);
        if (!ciclo) throw new Error('Ciclo no encontrado');
        this.ciclo.set(ciclo);
        this.prepararClases(ciclo);
        return forkJoin({
          inscripciones: this.service.inscripciones(this.cicloId),
          asistencias: this.service.asistencias(this.cicloId),
          finanzas: this.service.finanzas(this.cicloId),
        });
      }),
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: data => { this.inscripciones.set(data.inscripciones); this.asistencias.set(data.asistencias); this.finanzas.set(data.finanzas); },
      error: error => this.mostrarError(error, 'No fue posible cargar el ciclo.'),
    });
  }

  private recargarFinanzas(): void {
    this.service.finanzas(this.cicloId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: finanzas => this.finanzas.set(finanzas),
      error: error => this.mostrarError(error, 'El movimiento se guardó, pero no fue posible actualizar el resumen.'),
    });
  }

  private ejecutar(clave: string, request: Observable<MatrimonioMovimiento>, success: () => void): void {
    if (this.guardando()) return;
    this.guardando.set(true);
    this.limpiarMensajes();
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: () => { success(); this.mensaje.set(this.mensaje() || 'Movimiento registrado correctamente.'); this.recargarFinanzas(); },
      error: error => this.mostrarError(error, `No fue posible completar la operación de ${clave}.`),
    });
  }

  private correccionValida(tipo: MatrimonioTipoMovimiento, value: ReturnType<typeof this.correccionForm.getRawValue>): boolean {
    if (tipo === 'STOCK_ENTRADA') return value.cantidad > 0;
    if (tipo === 'VENTA_LIBRO') return value.inscripcionId > 0 && value.cantidad > 0 && value.precioUnitario > 0;
    if (tipo === 'PAGO_LIBRO') return value.inscripcionId > 0 && value.monto > 0;
    if (tipo === 'OFRENDA') return value.claseId > 0 && value.efectivo >= 0 && value.transferencia >= 0 && value.efectivo + value.transferencia > 0;
    return !!value.concepto.trim() && !!value.fecha && value.monto > 0;
  }

  private prepararClases(ciclo: MatrimonioCiclo): void {
    this.clasesEditor.clear();
    for (const clase of ciclo.clases) {
      this.clasesEditor.push(this.fb.nonNullable.group({ nombre: [clase.nombre, [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]], fecha: [clase.fecha, Validators.required] }));
    }
  }

  private revocarComprobante(): void {
    const actual = this.comprobante();
    if (actual) this.document.defaultView?.URL.revokeObjectURL(actual.url);
    this.comprobante.set(null);
  }

  private descargarUrl(url: string, nombre: string): void {
    const anchor = this.document.createElement('a');
    anchor.href = url;
    anchor.download = nombre;
    anchor.hidden = true;
    this.document.body.appendChild(anchor);
    try { anchor.click(); } finally { anchor.remove(); }
  }

  private mostrarError(error: unknown, fallback: string): void {
    this.error.set(this.errorMapper.message(error, { fallback }));
  }

  private limpiarMensajes(): void {
    this.error.set('');
    this.mensaje.set('');
  }
}
