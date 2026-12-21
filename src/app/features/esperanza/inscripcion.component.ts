import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { EsperanzaService, Evento, Persona, Solicitud, vinculos } from '../../core/services/esperanza.service';
import { FamiliaComponent } from './familia.component';

const nueva = (): Persona => ({ nombres:'', apellidos:'', telefono:'', dias:[] });

@Component({
  imports:[FormsModule,FamiliaComponent], changeDetection:ChangeDetectionStrategy.Eager,
  templateUrl:'./inscripcion.component.html', styleUrl:'./esperanza.css'
})
export class InscripcionComponent {
  private readonly api = inject(EsperanzaService);
  evento?: Evento;
  paso = 0;
  error = '';
  enviando = false;
  datos: Solicitud = { id:crypto.randomUUID(), anfitrion:nueva(), invitados:[], pastor:'', correo:'', lider:'', autorizado:false, informado:false };
  readonly opciones = [{texto:'Sábado 23',dias:[23]}, {texto:'Domingo 24',dias:[24]}, {texto:'Ambos días',dias:[23,24]}];
  constructor() { this.cargar(); }
  cargar() {
    this.error='';
    this.api.evento().subscribe({next:e=>this.evento=e,error:()=>this.error='No pudimos consultar la inscripción. Revisa tu conexión.'});
  }
  get personas() { return [this.datos.anfitrion,...this.datos.invitados]; }
  total(dia:number) { return this.personas.filter(p=>p.dias.includes(dia)).length; }
  readonly vinculos=vinculos;
  readonly infantil='Ministerio Infantil';
  cambiarRed(p:Persona,red:string) {
    p.pastor=red;
    if(red===this.infantil) p.lider=null;
  }
  get visitas(){return this.datos.invitados.filter(p=>p.vinculo==='INVITADO');}
  get familia(){return this.datos.invitados.filter(p=>p.vinculo==='FAMILIAR');}
  get invitados(){return this.visitas.length;}
  get familiares(){return this.familia.length;}
  private readonly claves = new WeakMap<Persona,number>();
  private consecutivo=0;
  clave(p:Persona){
    if(!this.claves.has(p)) this.claves.set(p,++this.consecutivo);
    return this.claves.get(p)!;
  }
  quitar(p:Persona){this.datos.invitados=this.datos.invitados.filter(item=>item!==p);}
  agregar(familiar=false) {
    if(familiar ? this.familiares>=20 : this.invitados>=5)return;
    this.datos.invitados.push({...nueva(), vinculo:familiar?'FAMILIAR':'INVITADO',
      dias:familiar?this.datos.anfitrion.dias:[],
      pastor:familiar?this.datos.pastor:null, lider:familiar && this.datos.pastor!==this.infantil?this.datos.lider:null});
  }
  ir(paso:number) {
    if(paso===1) this.familia.forEach(p=>p.dias=this.datos.anfitrion.dias);
    this.error=''; this.paso=paso;
    document.getElementById('progreso')?.scrollIntoView({block:'start'});
  }
  continuar(form:NgForm) {
    this.error='';
    const faltaDia = this.paso===0 ? !this.datos.anfitrion.dias.length : this.datos.invitados.some(p=>!p.dias.length);
    if(form.invalid || faltaDia) {
      form.control.markAllAsTouched();
      this.error='Revisa los campos obligatorios y el formato de los datos.';
      document.querySelector<HTMLElement>('form .ng-invalid')?.focus();
      return;
    }
    if(this.paso<2) { this.ir(this.paso+1); return; }
    if(this.enviando || !this.datos.autorizado || !this.datos.informado) return;
    this.enviando=true;
    this.api.inscribir(this.datos).subscribe({
      next:()=>{ this.enviando=false; this.ir(3); },
      error:e=>{
        this.enviando=false;
        this.error=e.status===429?'Demasiados envíos. Espera un minuto antes de reintentar.':
          e.error?.message || 'No pudimos confirmar el envío. Revisa tu conexión y vuelve a intentarlo.';
      }
    });
  }
  mas() {
    this.datos={...this.datos,id:crypto.randomUUID(),invitados:[],autorizado:false,informado:false};
    this.ir(1);
  }
}
