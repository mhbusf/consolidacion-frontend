import { provideHttpClient } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { MatrimonioCiclo } from '../../../core/models/matrimonio.model';
import { MatrimonioService } from '../../../core/services/matrimonio.service';
import { MatrimonioPortalComponent } from './matrimonio-portal.component';

describe('MatrimonioPortalComponent', () => {
  let fixture: ComponentFixture<MatrimonioPortalComponent>;
  let service: jasmine.SpyObj<MatrimonioService>;

  beforeEach(async () => {
    service = jasmine.createSpyObj<MatrimonioService>('MatrimonioService', ['ciclos', 'crearCiclo', 'abrirCiclo', 'cerrarCiclo']);
    service.ciclos.and.returnValue(of([]));
    await TestBed.configureTestingModule({
      imports: [MatrimonioPortalComponent],
      providers: [provideHttpClient(), provideRouter([]), { provide: MatrimonioService, useValue: service }],
    }).compileComponents();
    fixture = TestBed.createComponent(MatrimonioPortalComponent);
    fixture.detectChanges();
  });

  it('inicia con 8 clases y permite una novena sin superar el máximo', () => {
    expect(fixture.componentInstance.clases.length).toBe(8);
    fixture.componentInstance.agregarClase();
    fixture.componentInstance.agregarClase();
    expect(fixture.componentInstance.clases.length).toBe(9);
    fixture.componentInstance.quitarClase();
    expect(fixture.componentInstance.clases.length).toBe(8);
  });

  it('crea clases consecutivas con los datos del formulario', () => {
    const component = fixture.componentInstance;
    component.form.patchValue({ anio: 2027, numero: 2, nombre: ' Ciclo parejas ' });
    component.clases.controls.forEach((control, index) => control.setValue({ nombre: ` Tema ${index + 1} `, fecha: `2027-0${index + 1}-01` }));
    service.crearCiclo.and.returnValue(of({ id: 1 } as MatrimonioCiclo));

    component.crear();

    const request = service.crearCiclo.calls.mostRecent().args[0];
    expect(request.nombre).toBe('Ciclo parejas');
    expect(request.clases.map(item => item.orden)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(request.clases[0].nombre).toBe('Tema 1');
  });
});
