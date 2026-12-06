import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { BautismoDashboard, BautismoInscripcion, BautismoJornada } from '../../../core/models/bautismo.model';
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
    component.jornadas.set([jornada(1), jornada(2)]);
    component.inscripciones.set([inscripcion(99, 9)]);
    component.redSeleccionadaId.set(3);

    component.seleccionarJornada(1);
    expect(component.inscripciones()).toEqual([]);
    expect(component.redSeleccionadaId()).toBeNull();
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

  it('deja los históricos solo en el dashboard y carga la jornada operativa', () => {
    service.jornadas.and.returnValue(of([
      jornada(90, true, 'Histórico 2025'),
      jornada(13, false, 'Fiesta Bautismo Diciembre 2026'),
    ]));

    fixture.detectChanges();

    const component = fixture.componentInstance;
    const opciones: HTMLOptionElement[] = Array.from(fixture.nativeElement.querySelectorAll('.journey-bar option'));
    expect(component.jornadas().length).toBe(2);
    expect(component.jornadasOperativas().map(item => item.id)).toEqual([13]);
    expect(component.jornadaSeleccionadaId()).toBe(13);
    expect(opciones.length).toBe(1);
    expect(opciones[0].textContent).toContain('Fiesta Bautismo Diciembre 2026');
    expect(service.inscripciones).toHaveBeenCalledWith(13);
    expect(service.inscripciones).not.toHaveBeenCalledWith(90);

    component.seleccionarJornada(90);

    expect(component.jornadaSeleccionadaId()).toBe(13);
  });

  it('resume y filtra por red la jornada seleccionada', () => {
    const component = fixture.componentInstance;
    component.inscripciones.set([
      inscripcion(1, 1, 3, 'Pastor José Ferrada', 'PENDIENTE'),
      inscripcion(2, 1, 3, 'Pastor José Ferrada', 'BAUTIZADO'),
      inscripcion(3, 1, 4, 'Pastor Christian Jara', 'NO_BAUTIZADO'),
    ]);

    expect(component.resumenRedesJornada()).toEqual([
      { redId: 4, red: 'Pastor Christian Jara', inscritos: 1, pendientes: 0, bautizados: 0, noBautizados: 1 },
      { redId: 3, red: 'Pastor José Ferrada', inscritos: 2, pendientes: 1, bautizados: 1, noBautizados: 0 },
    ]);
    expect(component.metricasJornada().confirmados).toBe(2);

    component.seleccionarRed(3);

    expect(component.inscripcionesFiltradas().map(item => item.id)).toEqual([1, 2]);
    expect(component.redSeleccionada()?.red).toBe('Pastor José Ferrada');
  });

  it('registra directamente quién se bautizó realmente', () => {
    const component = fixture.componentInstance;
    const pendiente = inscripcion(1, 1, 3, 'Pastor José Ferrada', 'PENDIENTE');
    const bautizada = { ...pendiente, resultado: 'BAUTIZADO' as const, fechaResultado: '2026-12-13T12:00:00' };
    service.actualizarResultado.and.returnValue(of(bautizada));
    component.inscripciones.set([pendiente]);

    component.actualizarResultado(pendiente, 'BAUTIZADO');

    expect(service.actualizarResultado).toHaveBeenCalledOnceWith(1, 'BAUTIZADO');
    expect(component.inscripciones()[0].resultado).toBe('BAUTIZADO');
    expect(component.metricasJornada().bautizados).toBe(1);
    expect(service.dashboard).toHaveBeenCalled();
  });

  it('conecta los controles visibles de red y bautismo real', () => {
    const pendiente = inscripcion(1, 1, 3, 'Pastor José Ferrada', 'PENDIENTE');
    service.jornadas.and.returnValue(of([{
      id: 1, nombre: 'Bautismos diciembre', fecha: '2026-12-13', anio: 2026,
      estado: 'ABIERTO', historica: false, publicToken: 'token', horarios: [{ id: 2, hora: '11:00:00' }],
    }]));
    service.inscripciones.and.returnValue(of([pendiente]));
    service.actualizarResultado.and.returnValue(of({
      ...pendiente, resultado: 'BAUTIZADO', fechaResultado: '2026-12-13T12:00:00',
    }));

    fixture.detectChanges();

    let redButton: HTMLButtonElement = fixture.nativeElement.querySelector('.network-summary-card:not(.all-networks)');
    expect(redButton.getAttribute('aria-pressed')).toBe('false');
    expect(redButton.textContent).toContain('0 no bautizados');
    redButton.click();
    fixture.detectChanges();
    redButton = fixture.nativeElement.querySelector('.network-summary-card:not(.all-networks)');
    expect(redButton.getAttribute('aria-pressed')).toBe('true');

    let bautizadoButton: HTMLButtonElement = fixture.nativeElement.querySelector('.table-wrap .result-actions .yes');
    expect(bautizadoButton.getAttribute('aria-pressed')).toBe('false');
    bautizadoButton.click();
    fixture.detectChanges();
    bautizadoButton = fixture.nativeElement.querySelector('.table-wrap .result-actions .yes');
    expect(service.actualizarResultado).toHaveBeenCalledWith(1, 'BAUTIZADO');
    expect(bautizadoButton.getAttribute('aria-pressed')).toBe('true');
  });

  function inscripcion(
    id: number,
    jornadaId: number,
    redId = 3,
    red = 'Pastor José Ferrada',
    resultado: BautismoInscripcion['resultado'] = 'PENDIENTE',
  ): BautismoInscripcion {
    return {
      id, jornadaId, jornadaNombre: `Jornada ${jornadaId}`, anio: 2026, fecha: '2026-12-06',
      nombreCompleto: 'Ana Pérez', telefono: '56912345678', edad: 28,
      servidorGdc: 'Juan Servidor', redId, red, horarioId: 2,
      horario: '11:00:00', resultado, origen: 'PUBLICO',
      fechaInscripcion: '2026-11-30T12:00:00', fechaResultado: null,
    };
  }

  function jornada(id: number, historica = false, nombre = `Jornada ${id}`): BautismoJornada {
    return {
      id, nombre, fecha: historica ? null : '2026-12-13', anio: historica ? 2025 : 2026,
      estado: historica ? 'CERRADO' : 'ABIERTO', historica, publicToken: historica ? null : `token-${id}`,
      horarios: historica ? [] : [{ id: id * 10, hora: '11:00:00' }],
    };
  }
});
