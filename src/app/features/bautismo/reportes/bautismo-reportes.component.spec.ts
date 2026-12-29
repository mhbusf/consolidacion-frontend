import { HttpResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { BautismoReporte } from '../../../core/models/bautismo.model';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { BautismoReportesComponent } from './bautismo-reportes.component';

describe('BautismoReportesComponent', () => {
  let fixture: ComponentFixture<BautismoReportesComponent>;
  let service: jasmine.SpyObj<BautismoService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<BautismoService>('BautismoService', [
      'reporte', 'jornadas', 'exportarReporte', 'exportarBautizadosPorAnio', 'exportarReportePdf', 'informeInstitucional',
    ]);
    service.reporte.and.returnValue(of(reporte));
    service.jornadas.and.returnValue(of([
      {
        id: 5, nombre: 'Histórico 2026', fecha: null, anio: 2026,
        estado: 'CERRADO', historica: true, publicToken: null, horarios: [],
      },
      {
        id: 4, nombre: 'Bautismos diciembre', fecha: '2026-12-13', anio: 2026,
        estado: 'CERRADO', historica: false, publicToken: null, horarios: [],
      },
    ]));
    service.exportarReporte.and.returnValue(of(new HttpResponse({ body: new Blob() })));
    service.exportarBautizadosPorAnio.and.returnValue(of(new HttpResponse({ body: new Blob(['xlsx']) })));
    service.exportarReportePdf.and.returnValue(of(new HttpResponse({ body: new Blob(['pdf']) })));

    await TestBed.configureTestingModule({
      imports: [BautismoReportesComponent],
      providers: [
        { provide: BautismoService, useValue: service },
        { provide: HttpErrorMapperService, useValue: { message: () => 'Error' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BautismoReportesComponent);
  });

  it('inicia en el último año y conserva el histórico al cambiar el año', () => {
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(service.reporte).toHaveBeenCalledOnceWith();
    expect(component.anioSeleccionado()).toBe(2026);
    expect(component.totales().inscritos).toBe(3);
    expect(component.servidoresPorRed().length).toBe(1);
    expect(component.servidoresPorRed()[0].servidoresGdc.length).toBe(1);
    expect(component.servidoresPorRed()[0].servidoresGdc[0].totales.inscritos).toBe(3);
    expect(fixture.nativeElement.textContent).toContain('Evolución anual');
    expect(fixture.nativeElement.textContent).toContain('José Pérez');
    component.anioSeleccionado.set(2025);
    fixture.detectChanges();
    expect(component.totales().inscritos).toBe(2);
    expect(fixture.nativeElement.querySelector('.historico-total strong').textContent).toBe('4');
    expect(component.matriz()[0].total).toBe(4);
    service.informeInstitucional.and.returnValue(of(new HttpResponse({body:new Blob(['pdf'])})));
    component.exportarPdf(true);
    expect(service.informeInstitucional).toHaveBeenCalledOnceWith(2025);
  });

  it('aplica año y red tanto a la vista como a la exportación', () => {
    const pendiente = new Subject<HttpResponse<Blob>>();
    service.exportarReporte.and.returnValue(pendiente);
    fixture.detectChanges();
    const component = fixture.componentInstance;

    component.anioSeleccionado.set(2026);
    component.redSeleccionadaId.set(30);

    expect(component.totales().inscritos).toBe(3);
    component.exportarExcel();
    expect(service.exportarReporte).toHaveBeenCalledOnceWith(2026, 30);
    expect(component.exportando()).toBeTrue();
    pendiente.complete();
    expect(component.exportando()).toBeFalse();
  });

  it('rechaza un archivo Excel vacío', () => {
    fixture.detectChanges();

    fixture.componentInstance.exportarExcel();

    expect(fixture.componentInstance.errorExportacion()).toBe('El archivo Excel llegó vacío.');
  });

  it('exporta todos los bautizados del año seleccionado sin aplicar el filtro de red', () => {
    const pendiente = new Subject<HttpResponse<Blob>>();
    service.exportarBautizadosPorAnio.and.returnValue(pendiente);
    fixture.detectChanges();
    const component = fixture.componentInstance;
    component.anioSeleccionado.set(2026);
    component.redSeleccionadaId.set(30);

    component.exportarBautizadosAnio();

    expect(service.exportarBautizadosPorAnio).toHaveBeenCalledOnceWith(2026);
    expect(component.exportandoBautizados()).toBeTrue();
    pendiente.complete();
    expect(component.exportandoBautizados()).toBeFalse();
  });

  it('selecciona la última jornada cerrada y exporta su PDF', () => {
    fixture.detectChanges();

    expect(fixture.componentInstance.ultimoProcesoCerrado()?.id).toBe(4);
    fixture.componentInstance.exportarPdf();

    expect(service.exportarReportePdf).toHaveBeenCalledOnceWith();
    expect(fixture.nativeElement.textContent).toContain('Descargar PDF de jornada');
  });

  const reporte: BautismoReporte = {
    historico: {
      evolucion: [
        {anio:2025,bautizados:2,acumulado:2,crecimiento:null,recuperados:2,operacionales:0},
        {anio:2026,bautizados:2,acumulado:4,crecimiento:0,recuperados:0,operacionales:2},
      ],
      matriz:[{redId:30,red:'Pastor José Ferrada',pastoral:true,cantidades:[2,2],total:4}],
      subtotalesPastorales:[2,2],totalPastoral:4,
    },
    totales: { inscritos: 5, pendientes: 1, bautizados: 4, noBautizados: 0 },
    anios: [
      {
        anio: 2026,
        totales: { inscritos: 3, pendientes: 1, bautizados: 2, noBautizados: 0 },
        redes: [{
          redId: 30,
          red: 'Pastor José Ferrada',
          totales: { inscritos: 3, pendientes: 1, bautizados: 2, noBautizados: 0 },
          servidoresGdc: [{
            claveNormalizada: 'jose perez',
            servidorGdc: 'José Pérez',
            sinDato: false,
            totales: { inscritos: 3, pendientes: 1, bautizados: 2, noBautizados: 0 },
          }],
        }],
      },
      {
        anio: 2025,
        totales: { inscritos: 2, pendientes: 0, bautizados: 2, noBautizados: 0 },
        redes: [{
          redId: 30,
          red: 'Pastor José Ferrada',
          totales: { inscritos: 2, pendientes: 0, bautizados: 2, noBautizados: 0 },
          servidoresGdc: [{
            claveNormalizada: 'jose perez',
            servidorGdc: 'José Pérez',
            sinDato: false,
            totales: { inscritos: 2, pendientes: 0, bautizados: 2, noBautizados: 0 },
          }],
        }],
      },
    ],
  };
});
