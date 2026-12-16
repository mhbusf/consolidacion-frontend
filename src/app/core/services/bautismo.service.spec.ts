import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { BautismoService } from './bautismo.service';

describe('BautismoService', () => {
  let service: BautismoService;
  let http: HttpTestingController;
  const api = `${environment.apiUrl}/bautismo`;
  const publicApi = `${environment.apiUrl}/public/bautismo`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BautismoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa los endpoints administrativos de jornadas y resultados', () => {
    service.jornadas().subscribe();
    let request = http.expectOne(`${api}/jornadas`);
    expect(request.request.method).toBe('GET');
    request.flush([]);

    const jornada = { nombre: 'Bautismos diciembre', fecha: '2026-12-06', horarios: ['11:00', '19:00'] };
    service.crearJornada(jornada).subscribe();
    request = http.expectOne(`${api}/jornadas`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(jornada);
    request.flush({});

    service.cerrarJornada(4).subscribe();
    request = http.expectOne(`${api}/jornadas/4/cerrar`);
    expect(request.request.method).toBe('PUT');
    request.flush(null);

    service.inscripciones(4).subscribe();
    request = http.expectOne(`${api}/jornadas/4/inscripciones`);
    expect(request.request.method).toBe('GET');
    request.flush([]);

    service.exportarDiplomas(4).subscribe();
    request = http.expectOne(`${api}/jornadas/4/diplomas/xlsx`);
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob());

    service.actualizarResultado(8, 'BAUTIZADO').subscribe();
    request = http.expectOne(`${api}/inscripciones/8/resultado`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ resultado: 'BAUTIZADO' });
    request.flush({});
  });

  it('administra redes y filtros del dashboard', () => {
    service.redes().subscribe();
    let request = http.expectOne(`${api}/redes`);
    request.flush([]);

    service.crearRed('Pastor de Red').subscribe();
    request = http.expectOne(`${api}/redes`);
    expect(request.request.body).toEqual({ nombre: 'Pastor de Red' });
    request.flush({});

    service.actualizarEstadoRed(3, false).subscribe();
    request = http.expectOne(`${api}/redes/3/estado`);
    expect(request.request.body).toEqual({ activa: false });
    request.flush({});

    service.dashboard(2026, 3).subscribe();
    request = http.expectOne(candidate => candidate.url === `${api}/dashboard`);
    expect(request.request.params.get('anio')).toBe('2026');
    expect(request.request.params.get('redId')).toBe('3');
    request.flush({ inscritos: 0, pendientes: 0, bautizados: 0, noBautizados: 0, porAnio: [], porRed: [] });
  });

  it('consulta y exporta los reportes con filtros opcionales', () => {
    service.reporte().subscribe();
    let request = http.expectOne(`${api}/reportes`);
    expect(request.request.method).toBe('GET');
    request.flush({ totales: { inscritos: 0, pendientes: 0, bautizados: 0, noBautizados: 0 }, anios: [] });

    service.exportarReporte(2026, 3).subscribe();
    request = http.expectOne(candidate => candidate.url === `${api}/reportes/xlsx`);
    expect(request.request.params.get('anio')).toBe('2026');
    expect(request.request.params.get('redId')).toBe('3');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob());

    service.exportarReporte().subscribe();
    request = http.expectOne(candidate => candidate.url === `${api}/reportes/xlsx`);
    expect(request.request.params.keys()).toEqual([]);
    request.flush(new Blob());

    service.exportarBautizadosPorProceso(4).subscribe();
    request = http.expectOne(candidate => candidate.url === `${api}/reportes/bautizados/xlsx`);
    expect(request.request.params.get('jornadaId')).toBe('4');
    expect(request.request.params.has('anio')).toBeFalse();
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob());

    service.exportarBautizadosPorAnio(2026).subscribe();
    request = http.expectOne(candidate => candidate.url === `${api}/reportes/bautizados/xlsx`);
    expect(request.request.params.get('anio')).toBe('2026');
    expect(request.request.params.has('jornadaId')).toBeFalse();
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob());

    service.exportarReportePdf().subscribe();
    request = http.expectOne(`${api}/reportes/ultimo-proceso/pdf`);
    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    request.flush(new Blob());
  });

  it('codifica el token y mantiene mínimo el contrato público', () => {
    service.jornadaPublica('token con espacio').subscribe();
    let request = http.expectOne(`${publicApi}/token%20con%20espacio`);
    expect(request.request.method).toBe('GET');
    request.flush({ jornadaNombre: 'Bautismos', fecha: '2026-12-06', inscripcionesAbiertas: true, horarios: [], redes: [] });

    const body = {
      nombreCompleto: 'Ana Pérez', telefono: '56912345678', edad: 28,
      horarioId: 2, servidorGdc: 'Juan Servidor', redId: 3,
    };
    service.inscribir('token con espacio', body).subscribe();
    request = http.expectOne(`${publicApi}/token%20con%20espacio/inscripciones`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ resultado: 'INSCRIPCION_REGISTRADA' });
  });
});
