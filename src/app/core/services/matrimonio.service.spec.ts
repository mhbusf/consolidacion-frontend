import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { MatrimonioService } from './matrimonio.service';

describe('MatrimonioService', () => {
  let service: MatrimonioService;
  let http: HttpTestingController;
  const api = `${environment.apiUrl}/matrimonio`;
  const publicApi = `${environment.apiUrl}/public/matrimonio`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(MatrimonioService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('codifica tokens y respeta los contratos públicos', () => {
    service.infoPublica('token con espacio').subscribe();
    let request = http.expectOne(`${publicApi}/ciclos/token%20con%20espacio`);
    expect(request.request.method).toBe('GET');
    request.flush({});

    const registro = {
      nombreEl: 'Juan Pérez', telefonoEl: '56911111111', nombreElla: 'Ana Soto',
      telefonoElla: '56922222222', liderGdc: 'Líder GDC', situacion: 'NOVIOS' as const,
      fechaEstimadaBoda: null,
    };
    service.inscribir('abc', registro).subscribe();
    request = http.expectOne(`${publicApi}/ciclos/abc/inscripciones`);
    expect(request.request.body).toEqual(registro);
    request.flush({ resultado: 'INSCRIPCION_REGISTRADA' });

    service.infoAsistencia('qr').subscribe();
    request = http.expectOne(`${publicApi}/asistencia/qr`);
    expect(request.request.method).toBe('GET');
    request.flush({});

    service.registrarAsistencia('qr', 'uuid-pareja').subscribe();
    request = http.expectOne(`${publicApi}/asistencia/qr`);
    expect(request.request.body).toEqual({ inscripcionId: 'uuid-pareja' });
    request.flush({ resultado: 'ASISTENCIA_REGISTRADA' });
  });

  it('administra ciclos, clases y asistencia manual', () => {
    service.ciclos().subscribe();
    let request = http.expectOne(`${api}/ciclos`);
    expect(request.request.method).toBe('GET');
    request.flush([]);

    const ciclo = { anio: 2027, numero: 1, nombre: 'Fundamentos', clases: [] };
    service.crearCiclo(ciclo).subscribe();
    request = http.expectOne(`${api}/ciclos`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(ciclo);
    request.flush({});

    service.reemplazarClases(3, [{ nombre: 'Clase 1', orden: 1, fecha: '2027-01-10' }]).subscribe();
    request = http.expectOne(`${api}/ciclos/3/clases`);
    expect(request.request.body).toEqual({ clases: [{ nombre: 'Clase 1', orden: 1, fecha: '2027-01-10' }] });
    request.flush({});

    service.abrirCiclo(3).subscribe();
    request = http.expectOne(`${api}/ciclos/3/abrir`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toBeNull();
    request.flush({});

    service.cerrarCiclo(3).subscribe();
    request = http.expectOne(`${api}/ciclos/3/cerrar`);
    request.flush({});

    service.inscripciones(3).subscribe();
    request = http.expectOne(`${api}/ciclos/3/inscripciones`);
    request.flush([]);

    service.asistencias(3).subscribe();
    request = http.expectOne(`${api}/ciclos/3/asistencias`);
    request.flush([]);

    service.cambiarAsistencia(8, 12, false, 'Registro duplicado').subscribe();
    request = http.expectOne(`${api}/inscripciones/8/asistencias/12`);
    expect(request.request.body).toEqual({ presente: false, motivo: 'Registro duplicado' });
    request.flush({});
  });

  it('envía datos financieros multipart como JSON Blob y comprobante opcional', async () => {
    const file = new File(['imagen'], 'recibo.png', { type: 'image/png' });
    service.registrarPago(4, { inscripcionId: 2, monto: 15000, medioPago: 'TRANSFERENCIA' }, file).subscribe();
    const request = http.expectOne(`${api}/ciclos/4/finanzas/pagos`);
    expect(request.request.method).toBe('POST');
    const form = request.request.body as FormData;
    const comprobante = form.get('comprobante') as File;
    expect(comprobante.name).toBe('recibo.png');
    expect(comprobante.type).toBe('image/png');
    const datos = form.get('datos') as Blob;
    expect(datos.type).toBe('application/json');
    expect(JSON.parse(await datos.text())).toEqual({ inscripcionId: 2, monto: 15000, medioPago: 'TRANSFERENCIA' });
    request.flush({});

    service.registrarOfrenda(4, { claseId: 9, efectivo: 5000, transferencia: 10000 }).subscribe();
    const ofrenda = http.expectOne(`${api}/ciclos/4/finanzas/ofrendas`);
    expect((ofrenda.request.body as FormData).has('comprobante')).toBeFalse();
    ofrenda.flush({});
  });

  it('expone inventario, ventas, gastos y todos los endpoints de corrección', () => {
    const cases: Array<{ run: () => void; url: string; method: string }> = [
      { run: () => service.finanzas(5).subscribe(), url: `${api}/ciclos/5/finanzas`, method: 'GET' },
      { run: () => service.registrarStock(5, 10).subscribe(), url: `${api}/ciclos/5/finanzas/stock`, method: 'POST' },
      { run: () => service.registrarVenta(5, { inscripcionId: 2, cantidad: 1, precioUnitario: 12000 }).subscribe(), url: `${api}/ciclos/5/finanzas/ventas`, method: 'POST' },
      { run: () => service.registrarGasto(5, { concepto: 'Café', fecha: '2027-01-01', monto: 1000, medioPago: 'EFECTIVO' }).subscribe(), url: `${api}/ciclos/5/finanzas/gastos`, method: 'POST' },
      { run: () => service.corregirStock(1, { motivo: 'Error', cantidad: 9 }).subscribe(), url: `${api}/finanzas/stock/1/correccion`, method: 'PUT' },
      { run: () => service.corregirVenta(2, { motivo: 'Error', inscripcionId: 3, cantidad: 1, precioUnitario: 11000 }).subscribe(), url: `${api}/finanzas/ventas/2/correccion`, method: 'PUT' },
      { run: () => service.corregirPago(3, { motivo: 'Error', inscripcionId: 3, monto: 5000, medioPago: 'EFECTIVO' }).subscribe(), url: `${api}/finanzas/pagos/3/correccion`, method: 'PUT' },
      { run: () => service.corregirOfrenda(4, { motivo: 'Error', claseId: 7, efectivo: 1, transferencia: 0 }).subscribe(), url: `${api}/finanzas/ofrendas/4/correccion`, method: 'PUT' },
      { run: () => service.corregirGasto(5, { motivo: 'Error', concepto: 'Agua', fecha: '2027-01-01', monto: 500, medioPago: 'EFECTIVO' }).subscribe(), url: `${api}/finanzas/gastos/5/correccion`, method: 'PUT' },
    ];
    for (const item of cases) {
      item.run();
      const request = http.expectOne(item.url);
      expect(request.request.method).withContext(item.url).toBe(item.method);
      request.flush(item.method === 'GET' ? { deudas: [], movimientos: [] } : {});
    }
  });

  it('descarga comprobantes y reportes como respuestas Blob', () => {
    service.comprobante(7).subscribe();
    let request = http.expectOne(`${api}/comprobantes/7`);
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['img']));

    service.reporte(4).subscribe();
    request = http.expectOne(`${api}/ciclos/4/reporte.pdf`);
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob(['pdf']));
  });
});
