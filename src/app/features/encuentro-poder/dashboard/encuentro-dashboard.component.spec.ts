import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of, Subject } from 'rxjs';
import { EncuentroAsistencia, EncuentroCiclo, EncuentroDashboard } from '../../../core/models/encuentro-poder.model';
import { EncuentroPoderService } from '../../../core/services/encuentro-poder.service';
import { EncuentroMentoriaService } from '../../../core/services/encuentro-mentoria.service';
import { ComunaService } from '../../../core/services/comuna.service';
import { EncuentroDashboardComponent } from './encuentro-dashboard.component';

const clases = [
  { id: 10, nombre: 'Clase 0 - Informativa', orden: 0, fecha: '2026-10-01', obligatoria: false, publicToken: 'c0', estado: 'FINALIZADA' as const },
  { id: 11, nombre: 'Clase 1', orden: 1, fecha: '2026-10-08', obligatoria: true, publicToken: 'c1', estado: 'FINALIZADA' as const },
  { id: 12, nombre: 'Clase 2', orden: 2, fecha: '2026-10-15', obligatoria: true, publicToken: 'c2', estado: 'EN_CURSO' as const },
  { id: 13, nombre: 'Clase 3', orden: 3, fecha: '2026-10-22', obligatoria: true, publicToken: 'c3', estado: 'PROGRAMADA' as const },
];

const ciclo: EncuentroCiclo = {
  id: 1,
  nombre: 'Octubre 2026',
  fechaInicio: '2026-10-01',
  estado: 'ABIERTO',
  publicToken: 'ciclo-token',
  clases,
};

function dashboard(): EncuentroDashboard {
  return {
    ciclo,
    inscritos: 1,
    activos: 1,
    noContinuaron: 0,
    conAsistencia: 0,
    completos: 0,
    pendientes: 1,
    clases: clases.map(clase => ({
      claseId: clase.id,
      nombre: clase.nombre,
      fecha: clase.fecha,
      presentes: 0,
      inscritos: 1,
      ausentes: clase.id === 11 ? 1 : 0,
      estado: clase.estado,
    })),
    participantes: [{
      persona: { id: 21, nombreCompleto: 'Persona Prueba', telefono: '+56912345678', comuna: 'Santiago' },
      mentorNombre: 'Mentor Prueba',
      invitadoPor: 'Líder Prueba',
      inscrito: true,
      clasesCompletadas: 0,
      clasesFaltantes: ['Clase 1', 'Clase 2', 'Clase 3'],
      estado: 'PENDIENTE',
      asistencias: [],
    }],
    participantesInactivos: [],
    graduados: [],
    historialNoContinuaron: [],
  };
}

describe('EncuentroDashboardComponent', () => {
  let fixture: ComponentFixture<EncuentroDashboardComponent>;
  let component: EncuentroDashboardComponent;
  let service: jasmine.SpyObj<EncuentroPoderService>;
  let mentoriaService: jasmine.SpyObj<EncuentroMentoriaService>;
  let comunaService: jasmine.SpyObj<ComunaService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<EncuentroPoderService>('EncuentroPoderService', [
      'ciclos', 'dashboard', 'registrarAsistencia', 'historial', 'exportar', 'importar',
      'previewContinuidad', 'confirmarContinuidad', 'inscritos', 'actualizarInscripcion',
      'inscribirTardia',
    ]);
    service.ciclos.and.returnValue(of([{ ...ciclo, clases: [] }]));
    service.dashboard.and.callFake(() => of(dashboard()));
    service.inscritos.and.returnValue(of([]));
    mentoriaService = jasmine.createSpyObj<EncuentroMentoriaService>('EncuentroMentoriaService', [
      'asignaciones', 'mentoresHabilitados', 'asignarMentor', 'desasignarMentor',
    ]);
    mentoriaService.asignaciones.and.returnValue(of([]));
    mentoriaService.mentoresHabilitados.and.returnValue(of([]));
    comunaService = jasmine.createSpyObj<ComunaService>('ComunaService', ['listarTodas']);
    comunaService.listarTodas.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [EncuentroDashboardComponent],
      providers: [
        provideRouter([]),
        { provide: EncuentroPoderService, useValue: service },
        { provide: EncuentroMentoriaService, useValue: mentoriaService },
        { provide: ComunaService, useValue: comunaService },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(EncuentroDashboardComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('muestra una respuesta asíncrona sin necesitar otro clic', async () => {
    const respuesta = new Subject<EncuentroDashboard>();
    service.dashboard.and.returnValue(respuesta);
    fixture.autoDetectChanges();
    const select: HTMLSelectElement = fixture.nativeElement.querySelector('.toolbar select');
    select.value = '1';
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    respuesta.next(dashboard());
    respuesta.complete();
    await fixture.whenStable();

    expect(service.dashboard).toHaveBeenCalledOnceWith(1);
    expect(component.dashboard()?.ciclo.id).toBe(1);
    expect(component.claseSeleccionada()).toBe(12);
    expect(fixture.nativeElement.textContent).toContain('Persona Prueba');
    expect(fixture.nativeElement.textContent).toContain('Copiar enlace de asistencia');
    expect(fixture.nativeElement.querySelector('.attendance-actions')?.textContent).toContain('Copiar link de autoasistencia');
    const claseOptions = Array.from(fixture.nativeElement.querySelectorAll('.panel select option')) as HTMLOptionElement[];
    expect(claseOptions.find(option => option.textContent?.includes('Clase 0 - Informativa'))).toBeDefined();
    expect(fixture.nativeElement.textContent).toContain('1 ausente');
    expect(fixture.nativeElement.querySelector('a[href="/encuentro-poder/graduacion?cicloId=1"]')).not.toBeNull();
  });

  it('muestra asistencia antes de la asignación de mentoría', () => {
    component.dashboard.set(dashboard());
    fixture.detectChanges();

    const bloques = Array.from(fixture.nativeElement.querySelectorAll('.grid, app-encuentro-mentor-assignment')) as HTMLElement[];
    expect(bloques[0].classList.contains('grid')).toBeTrue();
    expect(bloques[1].tagName).toBe('APP-ENCUENTRO-MENTOR-ASSIGNMENT');
  });

  it('abre la inscripción tardía para el ciclo seleccionado', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    fixture.detectChanges();

    const buttons = Array.from(fixture.nativeElement.querySelectorAll('.toolbar button')) as HTMLButtonElement[];
    const button = buttons.find(item => item.textContent?.includes('Inscripción tardía'))!;
    button.click();
    fixture.detectChanges();

    expect(component.inscripcionTardiaAbierta()).toBeTrue();
    expect(fixture.nativeElement.querySelector('app-encuentro-inscripcion-tardia')).not.toBeNull();
  });

  it('mueve participantes del ciclo al final y separa el estado de graduación', () => {
    component.dashboard.set(dashboard());
    fixture.detectChanges();

    const bloques = Array.from(fixture.nativeElement.querySelectorAll(
      'app-encuentro-mentor-assignment, .graduation-access, app-encuentro-participantes-admin',
    )) as HTMLElement[];
    expect(bloques.map(bloque => bloque.tagName || bloque.className)).toEqual([
      'APP-ENCUENTRO-MENTOR-ASSIGNMENT',
      'SECTION',
      'APP-ENCUENTRO-PARTICIPANTES-ADMIN',
    ]);
    expect(fixture.nativeElement.querySelector('.pending-graduation')).toBeNull();
  });

  it('muestra una estrella junto al nombre solo cuando la persona está graduada', () => {
    expect(fixture.nativeElement.querySelector('.attendee .graduate-star')).toBeNull();
    const data = dashboard();
    const graduado = {
      ...data.participantes[0],
      clasesCompletadas: 3,
      clasesFaltantes: [],
      estado: 'COMPLETO' as const,
    };
    component.dashboard.set({ ...data, participantes: [graduado], graduados: [graduado] });
    fixture.detectChanges();

    const estrella: HTMLElement = fixture.nativeElement.querySelector('.attendee .graduate-star');
    expect(estrella.textContent).toContain('★');
    expect(estrella.getAttribute('title')).toBe('Graduado');
  });

  it('actualiza la asistencia localmente sin volver a descargar el dashboard', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    component.seleccionarClase(11);
    const asistencia: EncuentroAsistencia = {
      id: 31,
      personaId: 21,
      claseId: 11,
      clase: 'Clase 1',
      metodo: 'MANUAL',
      fechaHora: '2026-10-08T20:00:00',
    };
    service.registrarAsistencia.and.returnValue(of(asistencia));

    component.marcar(component.dashboard()!.participantes[0]);

    expect(service.registrarAsistencia).toHaveBeenCalledOnceWith(21, 11);
    expect(service.dashboard).toHaveBeenCalledTimes(1);
    expect(component.dashboard()?.conAsistencia).toBe(1);
    expect(component.dashboard()?.clases.find(clase => clase.claseId === 11)?.presentes).toBe(1);
    expect(component.dashboard()?.clases.find(clase => clase.claseId === 11)?.ausentes).toBe(0);
    expect(component.dashboard()?.participantes[0].clasesCompletadas).toBe(1);
  });

  it('registra clase 0 sin sumarla al progreso de graduación', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    component.seleccionarClase(10);
    service.registrarAsistencia.and.returnValue(of({
      id: 30,
      personaId: 21,
      claseId: 10,
      clase: 'Clase 0 - Informativa',
      metodo: 'MANUAL',
      fechaHora: '2026-10-01T20:00:00',
    }));

    component.marcar(component.dashboard()!.participantes[0]);

    expect(service.registrarAsistencia).toHaveBeenCalledOnceWith(21, 10);
    expect(component.dashboard()?.clases.find(clase => clase.claseId === 10)?.presentes).toBe(1);
    expect(component.dashboard()?.participantes[0].asistencias).toHaveSize(1);
    expect(component.dashboard()?.participantes[0].clasesCompletadas).toBe(0);
    expect(component.dashboard()?.participantes[0].estado).toBe('PENDIENTE');
  });

  it('conserva la clase elegida al actualizar el mismo ciclo', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    component.seleccionarClase(12);

    component.cargar();

    expect(component.claseSeleccionada()).toBe(12);
  });

  it('no permite que una lectura antigua borre una asistencia confirmada', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    component.seleccionarClase(11);
    const confirmacion = new Subject<EncuentroAsistencia>();
    service.registrarAsistencia.and.returnValue(confirmacion);
    component.marcar(component.dashboard()!.participantes[0]);
    const lecturaAntigua = new Subject<EncuentroDashboard>();
    service.dashboard.and.returnValue(lecturaAntigua);
    component.cargar();
    confirmacion.next({
      id: 32,
      personaId: 21,
      claseId: 11,
      clase: 'Clase 1',
      metodo: 'MANUAL',
      fechaHora: '2026-10-08T20:00:00',
    });
    confirmacion.complete();
    lecturaAntigua.next(dashboard());
    lecturaAntigua.complete();

    expect(component.dashboard()?.participantes[0].clasesCompletadas).toBe(1);
    expect(component.dashboard()?.clases.find(clase => clase.claseId === 11)?.presentes).toBe(1);
    expect(service.dashboard).toHaveBeenCalledTimes(3);
  });

  it('impide marcar anticipadamente una clase programada', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    component.seleccionarClase(13);
    fixture.detectChanges();

    const button: HTMLButtonElement = fixture.nativeElement.querySelector('.attendee .mark');
    expect(button.disabled).toBeTrue();
    expect(button.textContent).toContain('Aún no disponible');

    component.marcar(component.dashboard()!.participantes[0]);
    expect(service.registrarAsistencia).not.toHaveBeenCalled();
  });

  it('genera el QR como PNG con la URL pública exacta', async () => {
    component.cicloSeleccionado.set(1);
    component.cargar();

    await component.generarQr(component.dashboard()!.ciclo.clases, 10);

    expect(component.qr()?.url).toBe(`${window.location.origin}/asistencia-encuentro/c0`);
    expect(component.qr()!.imagen.startsWith('data:image/png;base64,')).toBeTrue();
    expect(component.qr()?.nombre).toBe('Clase 0 - Informativa');
    expect(component.generandoQr()).toBeNull();
    fixture.detectChanges();
    const modal = fixture.nativeElement.querySelector('.qr-modal');
    expect(modal.getAttribute('role')).toBe('dialog');
    expect(modal.getAttribute('aria-modal')).toBe('true');
    expect(modal.querySelector('.close').getAttribute('aria-label')).toBe('Cerrar código QR');
  });

  it('descarga el QR manteniendo el formato PNG', () => {
    const anchor = document.createElement('a');
    const click = spyOn(anchor, 'click');
    spyOn(document, 'createElement').and.returnValue(anchor);
    component.qr.set({
      nombre: 'Clase 0 - Informativa',
      fecha: '2026-10-01',
      url: 'https://frontend.test/asistencia-encuentro/c0',
      imagen: 'data:image/png;base64,qr',
    });

    component.descargarQr();

    expect(anchor.href).toBe('data:image/png;base64,qr');
    expect(anchor.download).toBe('qr-clase-0---informativa.png');
    expect(click).toHaveBeenCalled();
  });

  it('previsualiza y confirma continuidad con el token exacto', () => {
    component.cicloSeleccionado.set(1);
    component.cargar();
    const preview = {
      cicloId: 1,
      claseId: 11,
      claseNombre: 'Clase 1',
      disponible: true,
      procesada: false,
      procesadaEn: null,
      previewToken: 'token-preview',
      candidatos: [{
        inscripcionId: 41,
        persona: { id: 21, nombreCompleto: 'Persona Prueba', telefono: '+56912345678' },
        mentorId: 9,
        mentorNombre: 'Mentor Prueba',
      }],
    };
    service.previewContinuidad.and.returnValue(of(preview));
    service.confirmarContinuidad.and.returnValue(of({ excluidos: 1, registros: [] }));
    component.previsualizarContinuidad();
    fixture.detectChanges();

    expect(component.continuidad()).toEqual(preview);
    expect(fixture.nativeElement.textContent).toContain('Mentor Prueba');
    const cargasMentoria = mentoriaService.asignaciones.calls.count();
    component.confirmarContinuidad();

    expect(service.confirmarContinuidad).toHaveBeenCalledOnceWith(1, 'token-preview');
    expect(component.continuidad()).toBeNull();
    expect(component.mensajeContinuidad()).toContain('1 persona no continúa');
    expect(mentoriaService.asignaciones.calls.count()).toBe(cargasMentoria + 1);
  });
});
