import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MatrimonioCiclo, MatrimonioFinanzas } from '../../../core/models/matrimonio.model';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { MatrimonioDetalleComponent } from './matrimonio-detalle.component';

describe('MatrimonioDetalleComponent', () => {
  let fixture: ComponentFixture<MatrimonioDetalleComponent>;
  let service: jasmine.SpyObj<MatrimonioService>;

  const ciclo: MatrimonioCiclo = {
    id: 1, anio: 2027, numero: 1, nombre: 'Ciclo 1', estado: 'ABIERTO', publicToken: 'publico',
    fechaApertura: '2027-01-01T10:00:00', fechaCierre: null,
    clases: [{ id: 10, nombre: 'Comunicación', orden: 1, fecha: '2027-01-10', qrToken: 'qr' }],
  };
  const finanzas: MatrimonioFinanzas = {
    stockIngresado: 1, librosVendidos: 0, stockDisponible: 1,
    ventas: 0, pagos: 0, deuda: 0, ofrendasEfectivo: 0, ofrendasTransferencia: 0,
    gastos: 0, saldoRecaudado: 0, deudas: [], movimientos: [],
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj<MatrimonioService>('MatrimonioService', [
      'ciclos', 'inscripciones', 'asistencias', 'finanzas', 'registrarVenta',
    ]);
    service.ciclos.and.returnValue(of([ciclo]));
    service.inscripciones.and.returnValue(of([]));
    service.asistencias.and.returnValue(of([]));
    service.finanzas.and.returnValue(of(finanzas));
    await TestBed.configureTestingModule({
      imports: [MatrimonioDetalleComponent],
      providers: [
        provideHttpClient(),
        provideRouter([]),
        { provide: MatrimonioService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => '1' } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MatrimonioDetalleComponent);
    fixture.detectChanges();
  });

  it('bloquea una venta superior al stock disponible antes de llamar a la API', () => {
    fixture.componentInstance.ventaForm.setValue({ inscripcionId: 1, cantidad: 2, precioUnitario: 10_000 });

    fixture.componentInstance.registrarVenta();

    expect(service.registrarVenta).not.toHaveBeenCalled();
    expect(fixture.componentInstance.error()).toContain('supera el stock');
  });

  it('elimina el archivo anterior cuando la nueva selección es inválida', () => {
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['imagen'], 'pago.png', { type: 'image/png' })] });
    fixture.componentInstance.seleccionarArchivo('pago', { target: input } as unknown as Event);
    expect(fixture.componentInstance.archivo('pago')?.name).toBe('pago.png');

    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['texto'], 'pago.txt', { type: 'text/plain' })] });
    fixture.componentInstance.seleccionarArchivo('pago', { target: input } as unknown as Event);

    expect(fixture.componentInstance.archivo('pago')).toBeUndefined();
    expect(fixture.componentInstance.error()).toContain('JPG o PNG');
  });

  it('normaliza teléfonos con o sin signo más para enlaces tel', () => {
    expect(fixture.componentInstance.telefonoHref('+56912345678')).toBe('tel:+56912345678');
    expect(fixture.componentInstance.telefonoHref('56 9 1234 5678')).toBe('tel:+56912345678');
  });
});
