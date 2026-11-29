import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { DiscipuladoService } from '../../../core/services/discipulado.service';
import { ComunaService } from '../../../core/services/comuna.service';
import { DiscipuladoDashboard } from '../../../core/models/discipulado.model';
import { DiscipuladoAdminComponent } from './discipulado-admin.component';

describe('DiscipuladoAdminComponent', () => {
  let fixture: ComponentFixture<DiscipuladoAdminComponent>;

  beforeEach(async () => {
    const service = jasmine.createSpyObj<DiscipuladoService>('DiscipuladoService', ['ciclos', 'discipuladores', 'dashboard', 'editarLeccion']);
    service.ciclos.and.returnValue(of([]));
    service.discipuladores.and.returnValue(of([]));
    const comunaService = jasmine.createSpyObj<ComunaService>('ComunaService', ['listarTodas']);
    comunaService.listarTodas.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [DiscipuladoAdminComponent],
      providers: [
        { provide: DiscipuladoService, useValue: service },
        { provide: ComunaService, useValue: comunaService },
      ],
    }).compileComponents();
    fixture = TestBed.createComponent(DiscipuladoAdminComponent);
    fixture.detectChanges();
  });

  it('crea exactamente doce filas de lección obligatorias', () => {
    const component = fixture.componentInstance;

    expect(component.leccionesForm.length).toBe(12);
    component.mostrarCreacion.set(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelectorAll('.lesson-form-row').length).toBe(12);
  });

  it('rechaza fechas que no sean estrictamente cronológicas', () => {
    const component = fixture.componentInstance;
    component.leccionesForm.controls.forEach((row, index) => row.get('fecha')?.setValue(`2027-04-${String(index + 1).padStart(2, '0')}`));
    expect(component.leccionesForm.valid).toBeTrue();

    component.leccionesForm.at(6).get('fecha')?.setValue('2027-04-06');

    expect(component.leccionesForm.hasError('fechasNoCronologicas')).toBeTrue();
  });

  it('rechaza nombres de lección en blanco', () => {
    fixture.componentInstance.leccionesForm.at(0).get('nombre')?.setValue('   ');

    expect(fixture.componentInstance.leccionesForm.at(0).get('nombre')?.hasError('required')).toBeTrue();
  });

  it('renderiza el contrato real del dashboard con progreso anidado', () => {
    const lecciones = Array.from({ length: 12 }, (_, index) => ({
      id: index + 1,
      orden: index + 1,
      nombre: `Lección ${index + 1}`,
      fecha: `2027-04-${String(index + 1).padStart(2, '0')}`,
      publicToken: `token-${index + 1}`,
      estado: 'PROGRAMADA' as const,
    }));
    const asistencias = lecciones.map(leccion => ({
      id: leccion.id === 1 ? 90 : null,
      leccionId: leccion.id,
      orden: leccion.orden,
      leccionNombre: leccion.nombre,
      fecha: leccion.fecha,
      asistio: leccion.id === 1,
      puedeModificar: true,
      metodo: leccion.id === 1 ? 'MANUAL' : null,
      fechaHora: leccion.id === 1 ? '2027-04-01T10:00:00' : null,
    }));
    const dashboard: DiscipuladoDashboard = {
      ciclo: { id: 4, nombre: 'Ciclo 2027', fechaInicio: '2027-04-01', fechaCierre: null, estado: 'ABIERTO', publicToken: 'ciclo-token', lecciones },
      inscritos: 1,
      conDiscipulador: 0,
      excepcionales: 0,
      graduados: 0,
      pendientes: 1,
      lecciones: lecciones.map(leccion => ({ ...leccion, leccionId: leccion.id, presentes: leccion.id === 1 ? 1 : 0, inscritos: 1, ausentes: 0 })),
      participantes: [{
        id: 20,
        cicloId: 4,
        cicloNombre: 'Ciclo 2027',
        personaEncuentroId: 12,
        nombre: 'Ana',
        apellido: 'Soto',
        telefono: '56912345678',
        comuna: 'Santiago',
        liderGdc: 'Luis Pérez',
        fechaInscripcion: '2027-03-01T10:00:00',
        evidenciaEncuentro: { personaId: 12, inscripcionId: 8, cicloId: 2, cicloNombre: 'Encuentro 2026' },
        excepcional: false,
        motivoExcepcion: null,
        excepcionPorId: null,
        fechaExcepcion: null,
        discipulador: null,
        fechaAsignacion: null,
        progreso: { leccionesCompletadas: 1, totalLecciones: 12, porcentaje: 8, estado: 'PENDIENTE', leccionesFaltantes: lecciones.slice(1).map(item => item.nombre), asistencias },
        feedback: [],
      }],
      graduadosDetalle: [],
    };

    fixture.componentInstance.dashboard.set(dashboard);
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Ana Soto');
    expect(fixture.nativeElement.textContent).toContain('1/12');
    expect(fixture.nativeElement.textContent).toContain('Encuentro 2026');
    expect(fixture.nativeElement.textContent).toContain('Editar');
  });
});
