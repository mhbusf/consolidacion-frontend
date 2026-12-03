import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { BienvenidaService } from './bienvenida.service';

describe('BienvenidaService', () => {
  let service: BienvenidaService;
  let http: HttpTestingController;
  const api = `${environment.apiUrl}/bienvenida`;
  const publicApi = `${environment.apiUrl}/public/bienvenida`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(BienvenidaService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('usa los endpoints administrativos de reuniones, cierre, inscripciones y asistencia', () => {
    service.reuniones().subscribe();
    let request = http.expectOne(`${api}/reuniones`);
    expect(request.request.method).toBe('GET');
    request.flush([]);

    service.crearReunion({ nombre: 'Bienvenida abril', fecha: '2026-04-12', bautismoJornadaId: 7 }).subscribe();
    request = http.expectOne(`${api}/reuniones`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ nombre: 'Bienvenida abril', fecha: '2026-04-12', bautismoJornadaId: 7 });
    request.flush({ id: 4, nombre: 'Bienvenida abril', fecha: '2026-04-12', estado: 'ABIERTO', publicToken: 'abc' });

    service.cerrarReunion(4).subscribe();
    request = http.expectOne(`${api}/reuniones/4/cerrar`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toBeNull();
    request.flush(null);

    service.vincularBautismo(4, 8).subscribe();
    request = http.expectOne(`${api}/reuniones/4/bautismo`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ bautismoJornadaId: 8 });
    request.flush({});

    service.inscripciones(4).subscribe();
    request = http.expectOne(`${api}/reuniones/4/inscripciones`);
    expect(request.request.method).toBe('GET');
    request.flush([]);

    service.actualizarAsistencia(9, true).subscribe();
    request = http.expectOne(`${api}/inscripciones/9/asistencia`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ asistio: true });
    request.flush({});
  });

  it('usa los endpoints públicos sin modificar el contrato', () => {
    service.reunionPublica('token-publico').subscribe();
    let request = http.expectOne(`${publicApi}/token-publico`);
    expect(request.request.method).toBe('GET');
    request.flush({ reunionNombre: 'Bienvenida', fecha: '2026-04-12', inscripcionesAbiertas: true, bautismo: null });

    const body = {
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '8 meses', menosSeisMeses: false, bautizado: true, edad: 29,
      deseaBautizarse: null, bautismoHorarioId: null, bautismoRedId: null,
    };
    service.inscribir('token-publico', body).subscribe();
    request = http.expectOne(`${publicApi}/token-publico/inscripciones`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual(body);
    request.flush({ resultado: 'INSCRITO' });
  });
});
