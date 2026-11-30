import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { BautismoDashboard, BautismoInscripcion } from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { BautismoAdminComponent } from './bautismo-admin.component';

describe('BautismoAdminComponent', () => {
  let fixture: ComponentFixture<BautismoAdminComponent>;
  let service: jasmine.SpyObj<BautismoService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<BautismoService>('BautismoService', [
      'jornadas', 'redes', 'dashboard', 'inscripciones', 'crearJornada', 'cerrarJornada',
      'crearRed', 'actualizarEstadoRed', 'actualizarResultado',
    ]);
    service.jornadas.and.returnValue(of([]));
    service.redes.and.returnValue(of([]));
    service.dashboard.and.returnValue(of({
      inscritos: 0, pendientes: 0, bautizados: 0, noBautizados: 0, porAnio: [], porRed: [],
    }));
    service.inscripciones.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [BautismoAdminComponent],
      providers: [
        { provide: BautismoService, useValue: service },
        { provide: HttpErrorMapperService, useValue: { message: () => 'Error' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BautismoAdminComponent);
  });

  it('carga jornadas, redes y dashboard al iniciar', () => {
    fixture.detectChanges();

    expect(service.jornadas).toHaveBeenCalled();
    expect(service.redes).toHaveBeenCalled();
    expect(service.dashboard).toHaveBeenCalled();
  });

  it('limpia el roster e ignora respuestas de una jornada anterior', () => {
    const primera = new Subject<BautismoInscripcion[]>();
    const segunda = new Subject<BautismoInscripcion[]>();
    service.inscripciones.and.returnValues(primera, segunda);
    const component = fixture.componentInstance;
    component.inscripciones.set([inscripcion(99, 9)]);

    component.seleccionarJornada(1);
    expect(component.inscripciones()).toEqual([]);
    component.seleccionarJornada(2);
    primera.next([inscripcion(1, 1)]);
    expect(component.inscripciones()).toEqual([]);
    segunda.next([inscripcion(2, 2)]);
    expect(component.inscripciones().map(item => item.id)).toEqual([2]);
  });

  it('muestra las redes del año más reciente y permite cambiarlo', () => {
    const dashboard: BautismoDashboard = {
      inscritos: 254, pendientes: 0, bautizados: 254, noBautizados: 0,
      porAnio: [
        { anio: 2026, inscritos: 85, pendientes: 0, bautizados: 85, noBautizados: 0 },
        { anio: 2025, inscritos: 87, pendientes: 0, bautizados: 87, noBautizados: 0 },
      ],
      porRed: [],
    };
    service.dashboard.and.callFake((anio?: number) => of({
      ...dashboard,
      porRed: anio === 2025
        ? [{ redId: 2, red: 'Pastor José Ferrada', inscritos: 30, pendientes: 0, bautizados: 30, noBautizados: 0 }]
        : anio === 2026
          ? [{ redId: 1, red: 'Ministerio infantil', inscritos: 6, pendientes: 0, bautizados: 6, noBautizados: 0 }]
          : [],
    }));

    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(component.anioRedSeleccionado()).toBe(2026);
    expect(component.redesDelAnio().map(item => item.red)).toEqual(['Ministerio infantil']);
    expect(service.dashboard).toHaveBeenCalledWith(2026);

    component.seleccionarAnioRed(2025);

    expect(component.redesDelAnio().map(item => item.red)).toEqual(['Pastor José Ferrada']);
    expect(service.dashboard).toHaveBeenCalledWith(2025);
  });

  function inscripcion(id: number, jornadaId: number): BautismoInscripcion {
    return {
      id, jornadaId, jornadaNombre: `Jornada ${jornadaId}`, anio: 2026, fecha: '2026-12-06',
      nombreCompleto: 'Ana Pérez', telefono: '56912345678', edad: 28,
      servidorGdc: 'Juan Servidor', redId: 3, red: 'Pastor José Ferrada', horarioId: 2,
      horario: '11:00:00', resultado: 'PENDIENTE', origen: 'PUBLICO',
      fechaInscripcion: '2026-11-30T12:00:00', fechaResultado: null,
    };
  }
});
