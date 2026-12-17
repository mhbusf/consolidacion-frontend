import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AbstractControl, FormArray, FormBuilder, ReactiveFormsModule, ValidationErrors, ValidatorFn, Validators } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MatrimonioCiclo } from '../../../core/models/matrimonio.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { textoMatrimonioNoVacio } from '../matrimonio.validators';

export const fechasMatrimonioCronologicas: ValidatorFn = (control: AbstractControl): ValidationErrors | null => {
  const clases = control.value as Array<{ fecha?: string }> | null;
  if (!Array.isArray(clases) || clases.some(clase => !clase.fecha)) return null;
  return clases.every((clase, index) => index === 0 || clase.fecha! > clases[index - 1].fecha!)
    ? null : { fechasNoCronologicas: true };
};

@Component({
  selector: 'app-matrimonio-portal',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule, RouterLink],
  templateUrl: './matrimonio-portal.component.html',
  styleUrl: '../matrimonio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatrimonioPortalComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly service = inject(MatrimonioService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);

  readonly form = this.fb.nonNullable.group({
    anio: [new Date().getFullYear(), [Validators.required, Validators.min(2000), Validators.max(2100)]],
    numero: [1, [Validators.required, Validators.min(1), Validators.max(2)]],
    nombre: ['Fundamentos del Matrimonio', [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]],
    clases: this.fb.nonNullable.array([], fechasMatrimonioCronologicas),
  });
  readonly ciclos = signal<MatrimonioCiclo[]>([]);
  readonly cargando = signal(true);
  readonly guardando = signal(false);
  readonly mostrarCreacion = signal(false);
  readonly mutandoId = signal<number | null>(null);
  readonly mensaje = signal('');
  readonly error = signal('');
  readonly copiadoId = signal<number | null>(null);

  get clases(): FormArray {
    return this.form.controls.clases;
  }

  constructor() {
    for (let index = 0; index < 8; index++) this.agregarClase();
  }

  ngOnInit(): void {
    this.cargar();
  }

  agregarClase(): void {
    if (this.clases.length >= 9) return;
    const orden = this.clases.length + 1;
    this.clases.push(this.fb.nonNullable.group({
      nombre: [`Clase ${orden}`, [Validators.required, Validators.maxLength(120), textoMatrimonioNoVacio]],
      fecha: ['', Validators.required],
    }));
  }

  quitarClase(): void {
    if (this.clases.length > 8) this.clases.removeAt(this.clases.length - 1);
  }

  crear(): void {
    if (this.form.invalid || this.guardando()) {
      this.form.markAllAsTouched();
      return;
    }
    this.guardando.set(true);
    this.limpiarMensajes();
    const value = this.form.getRawValue();
    this.service.crearCiclo({
      anio: value.anio,
      numero: value.numero,
      nombre: value.nombre.trim(),
      clases: (value.clases as Array<{ nombre: string; fecha: string }>).map((clase, index) => ({
        ...clase,
        nombre: clase.nombre.trim(),
        orden: index + 1,
      })),
    }).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.guardando.set(false)),
    ).subscribe({
      next: ciclo => {
        this.ciclos.update(items => [ciclo, ...items]);
        this.mostrarCreacion.set(false);
        this.mensaje.set('Ciclo creado en borrador. Revísalo antes de abrir inscripciones.');
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible crear el ciclo.' })),
    });
  }

  cambiarEstado(ciclo: MatrimonioCiclo, abrir: boolean): void {
    if (this.mutandoId() !== null) return;
    const accion = abrir ? 'abrir las inscripciones' : 'cerrar el ciclo';
    if (!window.confirm(`¿Deseas ${accion} de ${ciclo.nombre}?`)) return;
    this.mutandoId.set(ciclo.id);
    this.limpiarMensajes();
    const request = abrir ? this.service.abrirCiclo(ciclo.id) : this.service.cerrarCiclo(ciclo.id);
    request.pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.mutandoId.set(null)),
    ).subscribe({
      next: actualizado => {
        this.ciclos.update(items => items.map(item => item.id === actualizado.id ? actualizado : item));
        this.mensaje.set(abrir ? 'Inscripciones abiertas.' : 'Ciclo cerrado correctamente.');
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: `No fue posible ${accion}.` })),
    });
  }

  async copiarInscripcion(ciclo: MatrimonioCiclo): Promise<void> {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/inscripcion-matrimonio/${ciclo.publicToken}`);
      this.copiadoId.set(ciclo.id);
    } catch {
      this.error.set('No fue posible copiar el enlace. Revisa los permisos del navegador.');
    }
  }

  etiquetaEstado(estado: MatrimonioCiclo['estado']): string {
    return estado === 'BORRADOR' ? 'Borrador' : estado === 'ABIERTO' ? 'Abierto' : 'Cerrado';
  }

  private cargar(): void {
    this.cargando.set(true);
    this.service.ciclos().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: ciclos => this.ciclos.set(ciclos),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar los ciclos.' })),
    });
  }

  private limpiarMensajes(): void {
    this.mensaje.set('');
    this.error.set('');
  }
}
