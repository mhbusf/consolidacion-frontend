import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { BautismoJornada } from '../../../core/models/bautismo.model';
import { BienvenidaInscripcion, BienvenidaReunion } from '../../../core/models/bienvenida.model';
import { BienvenidaService } from '../../../core/services/bienvenida.service';
import { BautismoService } from '../../../core/services/bautismo.service';
import { BienvenidaAdminComponent } from './bienvenida-admin.component';

describe('BienvenidaAdminComponent', () => {
  let fixture: ComponentFixture<BienvenidaAdminComponent>;
  let component: BienvenidaAdminComponent;
  let service: jasmine.SpyObj<BienvenidaService>;
  let bautismoService: jasmine.SpyObj<BautismoService>;

  const jornada: BautismoJornada = {
    id: 20, nombre: 'Bautismos abril', fecha: '2026-04-26', anio: 2026, estado: 'ABIERTO',
    historica: false, publicToken: 'bautismo-token', horarios: [{ id: 21, hora: '11:00:00' }],
  };
  const reunion: BienvenidaReunion = {
    id: 3, nombre: 'Bienvenida abril', fecha: '2026-04-12', estado: 'ABIERTO', publicToken: 'token-abc',
    bautismoJornadaId: 20, bautismoJornadaNombre: 'Bautismos abril',
  };
  const fueraPerfil: BienvenidaInscripcion = {
    id: 8, nombre: 'Ana', apellido: 'Pérez', telefono: '56912345678', invitadoPor: 'Luis Soto',
    tiempoIglesia: '2 años', menosSeisMeses: false, bautizado: true, edad: 30,
    deseaBautizarse: null, bautismo: null,
    fechaInscripcion: '2026-04-01T10:00:00', perfilObjetivo: false, asistio: false, fechaAsistencia: null,
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj<BienvenidaService>('BienvenidaService', [
      'reuniones', 'crearReunion', 'cerrarReunion', 'vincularBautismo', 'inscripciones', 'actualizarAsistencia',
    ]);
    bautismoService = jasmine.createSpyObj<BautismoService>('BautismoService', ['jornadas']);
    bautismoService.jornadas.and.returnValue(of([jornada]));
    service.reuniones.and.returnValue(of([reunion]));
    service.inscripciones.and.returnValue(of([fueraPerfil]));
    service.actualizarAsistencia.and.returnValue(of({ ...fueraPerfil, asistio: true, fechaAsistencia: '2026-04-12T18:00:00' }));
    service.cerrarReunion.and.returnValue(of(void 0));

    await TestBed.configureTestingModule({
      imports: [BienvenidaAdminComponent],
      providers: [
        { provide: BienvenidaService, useValue: service },
        { provide: BautismoService, useValue: bautismoService },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(BienvenidaAdminComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('genera el QR con la URL pública exacta', async () => {
    await component.generarQr();

    expect(component.qr()?.url).toBe(`${window.location.origin}/bienvenida/token-abc`);
    expect(component.qr()?.imagen.startsWith('data:image/png;base64,')).toBeTrue();
  });

  it('muestra una alerta clara sin impedir la asistencia de quien está fuera del perfil', () => {
    expect(fixture.nativeElement.querySelector('.profile-alert').textContent).toContain('Fuera del perfil objetivo');

    component.actualizarAsistencia(fueraPerfil, true);

    expect(service.actualizarAsistencia).toHaveBeenCalledOnceWith(8, true);
    expect(component.inscripciones()[0].asistio).toBeTrue();
  });

  it('crea y selecciona una nueva reunión', () => {
    const nueva = { ...reunion, id: 4, nombre: 'Bienvenida mayo', publicToken: 'token-mayo' };
    service.crearReunion.and.returnValue(of(nueva));
    component.form.setValue({ nombre: 'Bienvenida mayo', fecha: '2026-05-10', bautismoJornadaId: 20 });

    component.crearReunion();

    expect(service.crearReunion).toHaveBeenCalledOnceWith({
      nombre: 'Bienvenida mayo', fecha: '2026-05-10', bautismoJornadaId: 20,
    });
    expect(component.reunionSeleccionadaId()).toBe(4);
    expect(component.urlPublica()).toBe(`${window.location.origin}/bienvenida/token-mayo`);
  });

  it('cierra la reunión seleccionada', () => {
    spyOn(window, 'confirm').and.returnValue(true);

    component.cerrarReunion();

    expect(service.cerrarReunion).toHaveBeenCalledOnceWith(3);
    expect(component.reunionSeleccionada()?.estado).toBe('CERRADO');
  });
});
