import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { EsperanzaService } from '../../core/services/esperanza.service';
import { InscripcionComponent } from './inscripcion.component';

describe('Inscripción de Esperanza',()=>{
  it('permite cambiar la red y el líder de un hijo sin gastar cupos de invitados',async()=>{
    const api={evento:()=>of({abierto:true,pastores:['Red A','Red B']})};
    TestBed.configureTestingModule({imports:[InscripcionComponent],providers:[{provide:EsperanzaService,useValue:api}]});
    const f=TestBed.createComponent(InscripcionComponent);
    const c=f.componentInstance;
    c.paso=1;c.datos.pastor='Red A';c.datos.lider='Adultos';c.agregar(true);
    const hijo=c.datos.invitados[0];
    expect(hijo.lider).toBe('Adultos');
    const actualizar=async()=>{f.detectChanges();await f.whenStable();f.detectChanges();};
    await actualizar();
    const elegir=(indice:number,valor:string)=>{
      const select=f.nativeElement.querySelectorAll('app-familia select')[indice];
      select.value=valor;select.dispatchEvent(new Event('change'));
    };
    elegir(0,'HIJO');elegir(1,'Red B');elegir(2,'otro');
    await actualizar();
    const campo=f.nativeElement.querySelector('app-familia input');
    campo.value='Juvenil';campo.dispatchEvent(new Event('input'));
    await actualizar();
    expect(hijo).toEqual(jasmine.objectContaining({vinculo:'HIJO',pastor:'Red B',lider:'Juvenil'}));
    for(let i=0;i<6;i++)c.agregar();
    expect(c.invitados).toBe(5);expect(c.familiares).toBe(1);
  });
  it('conserva las jornadas independientes y valida el teléfono opcional al añadir invitados',async()=>{
    const api={evento:()=>of({abierto:true,pastores:['Red']})};
    TestBed.configureTestingModule({imports:[InscripcionComponent],providers:[{provide:EsperanzaService,useValue:api}]});
    const f=TestBed.createComponent(InscripcionComponent);
    const c=f.componentInstance;
    c.datos.anfitrion.dias=[23,24];
    c.paso=1;
    for(let i=0;i<6;i++)c.agregar();
    expect(c.datos.invitados.length).toBe(5);
    c.datos.invitados.forEach((p,i)=>Object.assign(p,{nombres:`Persona ${i}`,apellidos:'Test',dias:c.opciones[i%2].dias}));
    c.datos.invitados[1].telefono='123';
    f.detectChanges();await f.whenStable();f.detectChanges();
    f.nativeElement.querySelector('button[type=submit]').click();
    expect(c.paso).toBe(1);
    c.datos.invitados[1].telefono='';
    f.detectChanges();await f.whenStable();f.detectChanges();
    f.nativeElement.querySelector('button[type=submit]').click();
    expect(c.paso).toBe(2);
    expect(c.total(23)).toBe(4);
    expect(c.total(24)).toBe(3);
  });

  it('acepta ambos días sin invitados solo tras las dos autorizaciones',async()=>{
    const api={evento:()=>of({abierto:true,pastores:['Red']}),inscribir:jasmine.createSpy().and.returnValue(of(null))};
    TestBed.configureTestingModule({imports:[InscripcionComponent],providers:[{provide:EsperanzaService,useValue:api}]});
    const f=TestBed.createComponent(InscripcionComponent);
    const c=f.componentInstance;
    const actualizar=async()=>{f.detectChanges();await f.whenStable();f.detectChanges();};
    const enviar=async()=>{f.nativeElement.querySelector('button[type=submit]').click();await actualizar();};
    Object.assign(c.datos,{correo:'test@example.org',pastor:'Red',lider:'GDC'});
    Object.assign(c.datos.anfitrion,{nombres:'A',apellidos:'B',telefono:'912345678'});
    await actualizar();
    f.nativeElement.querySelectorAll('input[type=radio]')[2].click();
    await enviar();
    expect(c.paso).toBe(1);
    await enviar();
    expect(c.paso).toBe(2);
    const checks=f.nativeElement.querySelectorAll('input[type=checkbox]');
    checks[0].click();await enviar();expect(api.inscribir).not.toHaveBeenCalled();
    checks[1].click();await enviar();expect(api.inscribir).toHaveBeenCalledTimes(1);
    expect(c.datos.anfitrion.dias).toEqual([23,24]);
    expect(c.paso).toBe(3);
  });
});
