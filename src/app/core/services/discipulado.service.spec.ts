import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { DiscipuladoService } from './discipulado.service';

describe('DiscipuladoService', () => {
  let service: DiscipuladoService;
  let http: HttpTestingController;
  const api = `${environment.apiUrl}/discipulado`;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(DiscipuladoService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('crea un ciclo con sus doce lecciones tipadas', () => {
    const body = {
      nombre: 'Ciclo 2027',
      lecciones: Array.from({ length: 12 }, (_, index) => ({ orden: index + 1, nombre: `Lección ${index + 1}`, fecha: `2027-03-${String(index + 1).padStart(2, '0')}` })),
    };
    service.crearCiclo(body).subscribe();

    const request = http.expectOne(`${api}/ciclos`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.lecciones.length).toBe(12);
    expect(request.request.body).toEqual(body);
    request.flush({
      id: 1,
      nombre: body.nombre,
      fechaInicio: '2027-03-01',
      fechaCierre: null,
      estado: 'ABIERTO',
      publicToken: 'token',
      lecciones: [],
    });
  });

  it('envía asistencia reversible al endpoint administrativo', () => {
    service.actualizarAsistencia(41, 8, false).subscribe();

    const request = http.expectOne(`${api}/inscripciones/41/asistencias/8`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ asistio: false });
    request.flush({});
  });

  it('edita el nombre y la fecha de una lección', () => {
    service.editarLeccion(4, 9, { nombre: 'Vida devocional', fecha: '2027-05-08' }).subscribe();

    const request = http.expectOne(`${api}/ciclos/4/lecciones/9`);
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ nombre: 'Vida devocional', fecha: '2027-05-08' });
    request.flush({ id: 9, orden: 3, nombre: 'Vida devocional', fecha: '2027-05-08', publicToken: 'token', estado: 'PROGRAMADA' });
  });

  it('exige una desasignación explícita al limpiar el discipulador', () => {
    service.asignarDiscipulador(41, null).subscribe();

    const request = http.expectOne(`${api}/inscripciones/41/discipulador`);
    expect(request.request.body).toEqual({ discipuladorId: null, desasignar: true });
    request.flush({});
  });

  it('usa los endpoints públicos y codifica el token', () => {
    service.infoInscripcion('token con/segmento').subscribe();

    const request = http.expectOne(`${environment.apiUrl}/public/discipulado/ciclos/token%20con%2Fsegmento`);
    expect(request.request.method).toBe('GET');
    request.flush({ nombre: 'Ciclo', inscripcionesAbiertas: true, mensajeCierre: null, lecciones: [] });
  });

  it('adapta nombre y apellido al contrato de asistencia pública', () => {
    service.registrarAsistenciaPublica('token', {
      nombre: 'Ana',
      apellido: 'Pérez',
      telefono: '56912345678',
    }).subscribe();

    const request = http.expectOne(`${environment.apiUrl}/public/discipulado/asistencia/token`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ nombreCompleto: 'Ana Pérez', telefono: '56912345678' });
    request.flush({});
  });

  it('guarda feedback desde el portal de líder', () => {
    service.crearFeedback(15, 'Avanzó en su lectura').subscribe();

    const request = http.expectOne(`${api}/lider/inscripciones/15/feedback`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ contenido: 'Avanzó en su lectura' });
    request.flush({ id: 1, autorId: 7, autor: 'Líder Uno', contenido: 'Avanzó en su lectura', fechaCreacion: '2027-01-01' });
  });
});
