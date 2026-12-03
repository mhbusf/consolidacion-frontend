import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpErrorResponse } from '@angular/common/http';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of, throwError } from 'rxjs';
import { BienvenidaService } from '../../../core/services/bienvenida.service';
import { BienvenidaPublicComponent } from './bienvenida-public.component';

describe('BienvenidaPublicComponent', () => {
  let fixture: ComponentFixture<BienvenidaPublicComponent>;
  let component: BienvenidaPublicComponent;
  let service: jasmine.SpyObj<BienvenidaService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<BienvenidaService>('BienvenidaService', ['reunionPublica', 'inscribir']);
    service.reunionPublica.and.returnValue(of({
      reunionNombre: 'Bienvenida abril', fecha: '2026-04-12', inscripcionesAbiertas: true,
      bautismo: {
        jornadaId: 9, jornadaNombre: 'Bautismos abril', fecha: '2026-04-26',
        horarios: [{ id: 10, hora: '11:00:00' }], redes: [{ id: 11, nombre: 'Sin GDC' }],
      },
    }));
    service.inscribir.and.returnValue(of({ resultado: 'INSCRIPCION_REGISTRADA' }));

    await TestBed.configureTestingModule({
      imports: [BienvenidaPublicComponent],
      providers: [
        { provide: BienvenidaService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ token: 'token-bienvenida' }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(BienvenidaPublicComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('envía la inscripción aunque esté fuera del perfil objetivo', () => {
    component.form.setValue({
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 años', menosSeisMeses: false, bautizado: true, edad: 31,
      deseaBautizarse: null, bautismoHorarioId: null, bautismoRedId: null,
    });

    component.enviar();

    expect(service.inscribir).toHaveBeenCalledOnceWith('token-bienvenida', {
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 años', menosSeisMeses: false, bautizado: true, edad: 31,
      deseaBautizarse: null, bautismoHorarioId: null, bautismoRedId: null,
    });
    expect(component.confirmacion()).toContain('Ana Pérez');
  });

  it('exige nombre y apellido del líder de GDC o invitador', () => {
    component.form.controls.invitadoPor.setValue('Luis');

    expect(component.form.controls.invitadoPor.hasError('pattern')).toBeTrue();

    component.form.controls.invitadoPor.setValue('Luis Soto');

    expect(component.form.controls.invitadoPor.valid).toBeTrue();
  });

  it('muestra reunión cerrada y no renderiza el formulario', () => {
    fixture.destroy();
    service.reunionPublica.and.returnValue(of({
      reunionNombre: 'Bienvenida abril', fecha: '2026-04-12', inscripcionesAbiertas: false, bautismo: null,
    }));
    fixture = TestBed.createComponent(BienvenidaPublicComponent);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.querySelector('.closed').textContent).toContain('reunión está cerrada');
  });

  it('distingue una inscripción duplicada', () => {
    service.inscribir.and.returnValue(throwError(() => new HttpErrorResponse({ status: 409 })));
    component.form.setValue({
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 meses', menosSeisMeses: true, bautizado: false, edad: 25,
      deseaBautizarse: false, bautismoHorarioId: null, bautismoRedId: null,
    });

    component.enviar();

    expect(component.error()).toContain('Ya existe una inscripción');
  });

  it('exige horario y red cuando solicita bautizarse y los envía en una sola inscripción', () => {
    component.form.patchValue({
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 meses', menosSeisMeses: true, bautizado: false, edad: 25,
    });
    component.form.controls.deseaBautizarse.setValue(true);

    expect(component.form.controls.bautismoHorarioId.enabled).toBeTrue();
    expect(component.form.invalid).toBeTrue();

    component.form.patchValue({ bautismoHorarioId: 10, bautismoRedId: 11 });
    component.enviar();

    expect(service.inscribir).toHaveBeenCalledOnceWith('token-bienvenida', jasmine.objectContaining({
      deseaBautizarse: true, bautismoHorarioId: 10, bautismoRedId: 11,
    }));
    expect(component.confirmacion()).toContain('Bienvenida y Bautismos');
  });

  it('retira las opciones si la jornada de Bautismos dejó de estar disponible', () => {
    service.inscribir.and.returnValue(throwError(() => new HttpErrorResponse({
      status: 409,
      error: { message: 'La jornada de Bautismos no está disponible' },
    })));
    component.form.patchValue({
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 meses', menosSeisMeses: true, bautizado: false, edad: 25,
    });
    component.form.controls.deseaBautizarse.setValue(true);
    component.form.patchValue({ bautismoHorarioId: 10, bautismoRedId: 11 });

    component.enviar();

    expect(component.bautismo()).toBeNull();
    expect(component.error()).toContain('ya no está disponible');
    expect(component.form.controls.deseaBautizarse.disabled).toBeTrue();
  });
});
