import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { of } from 'rxjs';
import { DiscipuladoService } from '../../../core/services/discipulado.service';
import { DiscipuladoAsistenciaPublicComponent } from './discipulado-asistencia-public.component';

describe('DiscipuladoAsistenciaPublicComponent', () => {
  let fixture: ComponentFixture<DiscipuladoAsistenciaPublicComponent>;
  let component: DiscipuladoAsistenciaPublicComponent;
  let service: jasmine.SpyObj<DiscipuladoService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<DiscipuladoService>('DiscipuladoService', ['infoAsistencia', 'registrarAsistenciaPublica']);
    service.infoAsistencia.and.returnValue(of({
      cicloNombre: 'Discipulado 2027',
      leccionNombre: 'Identidad en Cristo',
      fecha: '2027-04-10',
      estado: 'EN_CURSO',
      asistenciaHabilitada: true,
    }));
    service.registrarAsistenciaPublica.and.returnValue(of({ mensaje: 'Asistencia registrada correctamente', yaRegistrada: false }));

    await TestBed.configureTestingModule({
      imports: [DiscipuladoAsistenciaPublicComponent],
      providers: [
        { provide: DiscipuladoService, useValue: service },
        { provide: ActivatedRoute, useValue: { snapshot: { paramMap: convertToParamMap({ token: 'token-leccion' }) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(DiscipuladoAsistenciaPublicComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('muestra y envía el formulario cuando el backend habilita la asistencia', () => {
    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    component.form.setValue({ nombre: 'Ana', apellido: 'Soto', telefono: '56912345678' });

    component.enviar();

    expect(service.registrarAsistenciaPublica).toHaveBeenCalledOnceWith('token-leccion', {
      nombre: 'Ana', apellido: 'Soto', telefono: '56912345678',
    });
    expect(component.registrada()).toBeTrue();
  });
});
