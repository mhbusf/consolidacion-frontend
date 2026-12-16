import { HttpResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { BautismoInscripcion, BautismoJornada } from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { BautismoAdminComponent } from './bautismo-admin.component';

describe('BautismoAdminComponent', () => {
  let fixture: ComponentFixture<BautismoAdminComponent>;
  let service: jasmine.SpyObj<BautismoService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<BautismoService>('BautismoService', [
      'jornadas', 'redes', 'inscripciones', 'crearJornada', 'cerrarJornada',
      'crearRed', 'actualizarEstadoRed', 'actualizarResultado', 'exportarDiplomas',
      'exportarBautizadosPorProceso',
    ]);
    service.jornadas.and.returnValue(of([]));
    service.redes.and.returnValue(of([]));
    service.inscripciones.and.returnValue(of([]));
    service.exportarDiplomas.and.returnValue(of(new HttpResponse({ body: new Blob() })));
    service.exportarBautizadosPorProceso.and.returnValue(of(new HttpResponse({ body: new Blob() })));

    await TestBed.configureTestingModule({
      imports: [BautismoAdminComponent],
      providers: [
        provideRouter([]),
        { provide: BautismoService, useValue: service },
        { provide: HttpErrorMapperService, useValue: { message: () => 'Error' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BautismoAdminComponent);
  });

  it('carga jornadas y redes al iniciar y enlaza los reportes', () => {
    fixture.detectChanges();

    expect(service.jornadas).toHaveBeenCalled();
    expect(service.redes).toHaveBeenCalled();
    const reportes: HTMLAnchorElement = fixture.nativeElement.querySelector('.report-link');
    expect(reportes.getAttribute('href')).toBe('/plan-vida-abundante/bautismos/reportes');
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

  it('deja los históricos fuera del selector y carga la jornada operativa', () => {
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

  it('agrupa por horario con las 11 arriba y las 19 abajo', () => {
    const component = fixture.componentInstance;
    component.inscripciones.set([
      { ...inscripcion(1, 1), nombreCompleto: 'Carlos Soto', horario: '19:00:00' },
      { ...inscripcion(2, 1), nombreCompleto: 'Beatriz Díaz', horario: '11:00:00' },
      { ...inscripcion(3, 1), nombreCompleto: 'Ana Pérez', horario: '11:00:00' },
      { ...inscripcion(4, 1), nombreCompleto: 'Daniela Mora', horario: null },
    ]);

    expect(component.gruposHorario().map(grupo => grupo.etiqueta))
      .toEqual(['11:00', '19:00', 'Sin horario']);
    expect(component.gruposHorario()[0].inscripciones.map(item => item.nombreCompleto))
      .toEqual(['Ana Pérez', 'Beatriz Díaz']);
    expect(component.gruposHorario()[1].inscripciones.map(item => item.nombreCompleto))
      .toEqual(['Carlos Soto']);
    expect(component.resumenHorariosJornada()).toEqual([
      { clave: '11:00', etiqueta: '11:00', total: 2 },
      { clave: '19:00', etiqueta: '19:00', total: 1 },
      { clave: 'SIN_HORARIO', etiqueta: 'Sin horario', total: 1 },
    ]);
  });

  it('muestra los totales generales de cada horario sobre la lista', () => {
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.jornadas.set([jornada(1)]);
    component.jornadaSeleccionadaId.set(1);
    component.inscripciones.set([
      { ...inscripcion(1, 1), horario: '11:00:00' },
      { ...inscripcion(2, 1), horario: '11:00:00' },
      { ...inscripcion(3, 1), horario: '19:00:00' },
    ]);
    fixture.detectChanges();

    const resumen = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('.schedule-total'));
    expect(resumen.map(item => ({
      horario: item.querySelector('strong')?.textContent,
      total: item.querySelector('b')?.textContent,
      unidad: item.querySelector('small')?.textContent,
    }))).toEqual([
      { horario: '11:00', total: '2', unidad: 'personas' },
      { horario: '19:00', total: '1', unidad: 'persona' },
    ]);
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

  it('ofrece el Excel de diplomas solo para una jornada cerrada con bautizados', () => {
    const descarga = new Subject<HttpResponse<Blob>>();
    const bautizada = inscripcion(1, 1, 3, 'Pastor José Ferrada', 'BAUTIZADO');
    service.jornadas.and.returnValue(of([{ ...jornada(1), estado: 'CERRADO' }]));
    service.inscripciones.and.returnValue(of([bautizada]));
    service.exportarDiplomas.and.returnValue(descarga);

    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.diploma-button');
    expect(button.textContent).toContain('Descargar diplomas (1)');
    button.click();
    expect(service.exportarDiplomas).toHaveBeenCalledOnceWith(1);
    expect(fixture.componentInstance.exportandoDiplomas()).toBeTrue();
    descarga.complete();
    expect(fixture.componentInstance.exportandoDiplomas()).toBeFalse();
  });

  it('exporta el listado completo de bautizados del proceso seleccionado', () => {
    const descarga = new Subject<HttpResponse<Blob>>();
    const bautizada = inscripcion(1, 7, 3, 'Pastor José Ferrada', 'BAUTIZADO');
    service.jornadas.and.returnValue(of([jornada(7)]));
    service.inscripciones.and.returnValue(of([bautizada]));
    service.exportarBautizadosPorProceso.and.returnValue(descarga);

    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.baptized-export-button');
    expect(button.textContent).toContain('Descargar bautizados (1)');
    button.click();
    expect(service.exportarBautizadosPorProceso).toHaveBeenCalledOnceWith(7);
    expect(fixture.componentInstance.exportandoBautizados()).toBeTrue();
    descarga.complete();
    expect(fixture.componentInstance.exportandoBautizados()).toBeFalse();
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
