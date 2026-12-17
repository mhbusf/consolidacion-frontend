import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { MatrimonioAsistenciaPublicComponent } from './matrimonio-asistencia-public.component';

describe('MatrimonioAsistenciaPublicComponent', () => {
  let fixture: ComponentFixture<MatrimonioAsistenciaPublicComponent>;
  let service: jasmine.SpyObj<MatrimonioService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<MatrimonioService>('MatrimonioService', ['infoAsistencia', 'registrarAsistencia']);
    service.infoAsistencia.and.returnValue(of({
      ciclo: 'Ciclo 1', clase: 'Comunicación', fecha: '2027-01-10', habilitada: true,
      parejas: [{ inscripcionId: 'uuid-1', nombrePareja: 'Juan y Ana' }],
    }));
    service.registrarAsistencia.and.returnValue(of({ resultado: 'ASISTENCIA_REGISTRADA' }));
    await TestBed.configureTestingModule({
      imports: [MatrimonioAsistenciaPublicComponent],
      providers: [
        { provide: MatrimonioService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: { get: () => 'qr-token' } } } },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(MatrimonioAsistenciaPublicComponent);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('envía el identificador público de la pareja y confirma incluso si ya existía', () => {
    fixture.componentInstance.form.setValue({ inscripcionId: 'uuid-1' });
    fixture.componentInstance.registrar();

    expect(service.registrarAsistencia).toHaveBeenCalledOnceWith('qr-token', 'uuid-1');
    expect(fixture.componentInstance.enviado()).toBeTrue();
    expect(fixture.componentInstance.data()?.parejas).toEqual([]);
    expect(fixture.componentInstance.data()?.habilitada).toBeFalse();
  });

  it('revalida la ventana antes de enviar y elimina el roster si ya cerró', () => {
    service.infoAsistencia.and.returnValue(of({
      ciclo: 'Ciclo 1', clase: 'Comunicación', fecha: '2027-01-10', habilitada: false, parejas: [],
    }));
    fixture.componentInstance.form.setValue({ inscripcionId: 'uuid-1' });

    fixture.componentInstance.registrar();

    expect(service.registrarAsistencia).not.toHaveBeenCalled();
    expect(fixture.componentInstance.data()?.parejas).toEqual([]);
    expect(fixture.componentInstance.error()).toContain('ya no está habilitada');
  });
});
