import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { finalize } from 'rxjs';
import { MatrimonioCiclo } from '../../../core/models/matrimonio.model';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { MatrimonioService } from '../../../core/services/matrimonio.service';

@Component({
  selector: 'app-matrimonio-reportes',
  standalone: true,
  imports: [CommonModule, RouterLink],
  templateUrl: './matrimonio-reportes.component.html',
  styleUrl: '../matrimonio.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class MatrimonioReportesComponent implements OnInit {
  private readonly service = inject(MatrimonioService);
  private readonly errorMapper = inject(HttpErrorMapperService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);

  readonly ciclos = signal<MatrimonioCiclo[]>([]);
  readonly cargando = signal(true);
  readonly exportandoId = signal<number | null>(null);
  readonly error = signal('');

  ngOnInit(): void {
    this.service.ciclos().pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.cargando.set(false)),
    ).subscribe({
      next: ciclos => this.ciclos.set(ciclos),
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible cargar los ciclos disponibles.' })),
    });
  }

  descargar(ciclo: MatrimonioCiclo): void {
    if (this.exportandoId() !== null) return;
    this.exportandoId.set(ciclo.id);
    this.error.set('');
    this.service.reporte(ciclo.id).pipe(
      takeUntilDestroyed(this.destroyRef),
      finalize(() => this.exportandoId.set(null)),
    ).subscribe({
      next: response => {
        if (!response.body?.size) {
          this.error.set('El reporte PDF llegó vacío.');
          return;
        }
        const api = this.document.defaultView?.URL;
        if (!api) return;
        const url = api.createObjectURL(response.body);
        const anchor = this.document.createElement('a');
        anchor.href = url;
        anchor.download = this.nombreArchivo(response.headers.get('Content-Disposition'), `fundamentos-matrimonio-ciclo-${ciclo.id}.pdf`);
        anchor.hidden = true;
        this.document.body.appendChild(anchor);
        try { anchor.click(); } finally { anchor.remove(); setTimeout(() => api.revokeObjectURL(url), 1_000); }
      },
      error: error => this.error.set(this.errorMapper.message(error, { fallback: 'No fue posible generar el reporte PDF.' })),
    });
  }

  fecha(value: string | null): string {
    if (!value) return 'Aún no cerrado';
    return new Intl.DateTimeFormat('es-CL', { dateStyle: 'medium' }).format(new Date(value));
  }

  private nombreArchivo(header: string | null, fallback: string): string {
    const encoded = /filename\*\s*=\s*UTF-8''([^;]+)/i.exec(header ?? '');
    if (!encoded?.[1]) return fallback;
    try { return decodeURIComponent(encoded[1]); } catch { return fallback; }
  }
}
