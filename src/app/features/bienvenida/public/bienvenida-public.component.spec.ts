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
    });

    component.enviar();

    expect(service.inscribir).toHaveBeenCalledOnceWith('token-bienvenida', {
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 años', menosSeisMeses: false, bautizado: true, edad: 31,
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
      reunionNombre: 'Bienvenida abril', fecha: '2026-04-12', inscripcionesAbiertas: false,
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
    });

    component.enviar();

    expect(component.error()).toContain('Ya existe una inscripción');
  });

  it('registra la respuesta no bautizado sin mostrar ni enviar preguntas adicionales', () => {
    component.form.patchValue({
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 meses', menosSeisMeses: true, bautizado: false, edad: 25,
    });
    component.enviar();

    expect(service.inscribir).toHaveBeenCalledOnceWith('token-bienvenida', {
      nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
      tiempoIglesia: '2 meses', menosSeisMeses: true, bautizado: false, edad: 25,
    });
    expect(fixture.nativeElement.textContent).not.toContain('¿Deseas bautizarte?');
  });
});
