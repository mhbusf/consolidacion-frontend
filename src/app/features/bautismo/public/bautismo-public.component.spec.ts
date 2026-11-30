import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { BautismoService } from '../../../core/services/bautismo.service';
import { HttpErrorMapperService } from '../../../core/services/http-error-mapper.service';
import { BautismoPublicComponent } from './bautismo-public.component';

describe('BautismoPublicComponent', () => {
  let fixture: ComponentFixture<BautismoPublicComponent>;
  let service: jasmine.SpyObj<BautismoService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<BautismoService>('BautismoService', ['jornadaPublica', 'inscribir']);
    service.jornadaPublica.and.returnValue(of({
      jornadaNombre: 'Bautismos diciembre',
      fecha: '2026-12-06',
      inscripcionesAbiertas: true,
      horarios: [{ id: 2, hora: '11:00:00' }],
      redes: [{ id: 3, nombre: 'Pastor José Ferrada' }],
    }));
    service.inscribir.and.returnValue(of({ resultado: 'INSCRIPCION_REGISTRADA' }));

    await TestBed.configureTestingModule({
      imports: [BautismoPublicComponent],
      providers: [
        { provide: BautismoService, useValue: service },
        { provide: HttpErrorMapperService, useValue: { message: () => 'Error' } },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ token: 'token-publico' }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BautismoPublicComponent);
    fixture.detectChanges();
  });

  it('carga la jornada, los horarios y las redes', () => {
    expect(service.jornadaPublica).toHaveBeenCalledWith('token-publico');
    expect(fixture.nativeElement.textContent).toContain('Bautismos diciembre');
    expect(fixture.nativeElement.textContent).toContain('Pastor José Ferrada');
    expect(fixture.nativeElement.textContent).toContain('11:00');
  });

  it('rechaza textos vacíos y edades decimales', () => {
    const component = fixture.componentInstance;
    component.form.patchValue({
      nombreCompleto: '   ', telefono: '56912345678', edad: 28.5,
      horarioId: 2, servidorGdc: '   ', redId: 3,
    });

    component.enviar();

    expect(component.form.invalid).toBeTrue();
    expect(service.inscribir).not.toHaveBeenCalled();
  });

  it('recorta los textos y envía el formulario válido', () => {
    const component = fixture.componentInstance;
    component.form.setValue({
      nombreCompleto: '  Ana Pérez  ', telefono: '56912345678', edad: 28,
      horarioId: 2, servidorGdc: '  Juan Servidor  ', redId: 3,
    });

    component.enviar();

    expect(service.inscribir).toHaveBeenCalledWith('token-publico', {
      nombreCompleto: 'Ana Pérez', telefono: '56912345678', edad: 28,
      horarioId: 2, servidorGdc: 'Juan Servidor', redId: 3,
    });
    expect(component.confirmacion()).toContain('Ana Pérez');
  });
});
