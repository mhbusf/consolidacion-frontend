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
    service = jasmine.createSpyObj<BautismoService>('BautismoService', ['reporte', 'exportarReporte']);
    service.reporte.and.returnValue(of(reporte));
    service.exportarReporte.and.returnValue(of(new HttpResponse({ body: new Blob() })));

    await TestBed.configureTestingModule({
      imports: [BautismoReportesComponent],
      providers: [
        { provide: BautismoService, useValue: service },
        { provide: HttpErrorMapperService, useValue: { message: () => 'Error' } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BautismoReportesComponent);
  });

  it('carga el reporte y agrupa servidores de todos los años por red', () => {
    fixture.detectChanges();

    const component = fixture.componentInstance;
    expect(service.reporte).toHaveBeenCalledOnceWith();
    expect(component.totales().inscritos).toBe(5);
    expect(component.servidoresPorRed().length).toBe(1);
    expect(component.servidoresPorRed()[0].servidoresGdc.length).toBe(1);
    expect(component.servidoresPorRed()[0].servidoresGdc[0].totales.inscritos).toBe(5);
    expect(fixture.nativeElement.textContent).toContain('Comparación anual');
    expect(fixture.nativeElement.textContent).toContain('José Pérez');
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

  const reporte: BautismoReporte = {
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
