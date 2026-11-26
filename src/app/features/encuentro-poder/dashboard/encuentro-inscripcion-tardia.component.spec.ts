import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EncuentroCiclo, EncuentroInscripcionTardiaResponse } from '../../../core/models/encuentro-poder.model';
import { EncuentroPoderService } from '../../../core/services/encuentro-poder.service';
import { EncuentroInscripcionTardiaComponent } from './encuentro-inscripcion-tardia.component';

describe('EncuentroInscripcionTardiaComponent', () => {
  let fixture: ComponentFixture<EncuentroInscripcionTardiaComponent>;
  let component: EncuentroInscripcionTardiaComponent;
  let service: jasmine.SpyObj<EncuentroPoderService>;

  const ciclo: EncuentroCiclo = {
    id: 3,
    nombre: 'Noviembre 2026',
    fechaInicio: '2026-11-01',
    estado: 'ABIERTO',
    publicToken: 'token',
    clases: [
      { id: 10, nombre: 'Clase 0 - Informativa', orden: 0, fecha: '2026-11-01', obligatoria: false, publicToken: 'c0', estado: 'FINALIZADA' },
      { id: 11, nombre: 'Clase 1', orden: 1, fecha: '2026-11-08', obligatoria: true, publicToken: 'c1', estado: 'FINALIZADA' },
      { id: 12, nombre: 'Clase 2', orden: 2, fecha: '2026-11-15', obligatoria: true, publicToken: 'c2', estado: 'FINALIZADA' },
      { id: 13, nombre: 'Clase 3', orden: 3, fecha: '2026-11-29', obligatoria: true, publicToken: 'c3', estado: 'PROGRAMADA' },
    ],
  };

  beforeEach(async () => {
    service = jasmine.createSpyObj<EncuentroPoderService>('EncuentroPoderService', ['inscribirTardia']);
    const respuesta = {
      inscripcion: {
        id: 301,
        persona: { id: 234, nombreCompleto: 'Luisa Cancino', telefono: '56937208600', comuna: 'La Florida' },
        cicloId: 3,
        fechaInscripcion: '2026-11-25T10:00:00',
        estadoParticipacion: 'ACTIVO' as const,
        invitadoPor: 'No sabe',
        tiempoCatedral: 'Meses',
        personaRevision: 'revision',
      },
      asistencias: [],
    } satisfies EncuentroInscripcionTardiaResponse;
    service.inscribirTardia.and.returnValue(of(respuesta));

    await TestBed.configureTestingModule({
      imports: [EncuentroInscripcionTardiaComponent],
      providers: [{ provide: EncuentroPoderService, useValue: service }],
    }).compileComponents();

    fixture = TestBed.createComponent(EncuentroInscripcionTardiaComponent);
    fixture.componentRef.setInput('ciclo', ciclo);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('envía la persona y solo las clases seleccionadas', () => {
    component.form.setValue({
      nombreCompleto: 'Luisa Cancino',
      telefono: '56937208600',
      comuna: 'La Florida',
      invitadoPor: 'No sabe',
      tiempoCatedral: 'Meses',
    });
    component.alternarClase(10, true);
    component.alternarClase(11, true);

    component.guardar();

    expect(service.inscribirTardia).toHaveBeenCalledOnceWith(3, {
      nombreCompleto: 'Luisa Cancino',
      telefono: '56937208600',
      comuna: 'La Florida',
      invitadoPor: 'No sabe',
      tiempoCatedral: 'Meses',
      claseIdsAsistidas: [10, 11],
    });
  });

  it('no permite seleccionar una clase programada desde la interfaz', () => {
    const opciones = Array.from(fixture.nativeElement.querySelectorAll('.class-option')) as HTMLElement[];
    const futura = opciones.find(opcion => opcion.textContent?.includes('Clase 3'))!;

    expect((futura.querySelector('input') as HTMLInputElement).disabled).toBeTrue();
    expect(futura.textContent).toContain('Aún no disponible');
  });
});
