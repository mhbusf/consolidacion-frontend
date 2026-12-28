import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { Acceso, Comprobante, EsperanzaService, Evento, JornadaPrivada, MiGrupo, Persona, Solicitud, vinculos } from '../../core/services/esperanza.service';
import { HttpErrorResponse } from '@angular/common/http';
import { map, Observable } from 'rxjs';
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
  modo:'inicio'|'nuevo'|'gestion'|'agregar'='inicio';
  acceso:Acceso={telefono:'',codigo:''};
  grupo?:MiGrupo;
  comprobante?:Comprobante;
  enlace='';
  aviso='';
  individual=false;
  readonly sinBus:number[]=[];
  readonly mismosDias=(a?:number[],b?:number[])=>a?.join(',')===b?.join(',');
  datos: Solicitud = { id:crypto.randomUUID(), anfitrion:nueva(), invitados:[], pastor:'', correo:'', lider:'', autorizado:false, informado:false };
  readonly opciones = [{texto:'Sábado 23',dias:[23]}, {texto:'Domingo 24',dias:[24]}, {texto:'Ambos días',dias:[23,24]}];
  constructor() {
    const token=new URLSearchParams(location.hash.slice(1)).get('invitacion');
    if(token){this.datos.invitacion=token;this.nuevo(true);}
    this.cargar();
  }
  nuevo(externo:boolean){
    this.modo='nuevo';this.datos.externo=externo;this.datos.generarEnlace=false;this.ir(0);
  }
  inicio(){
    history.replaceState(history.state,'',location.pathname);
    location.reload();
  }
  private fallo(e:HttpErrorResponse){
    this.enviando=false;
    this.error=e.status===429?'Demasiados envíos. Espera un minuto antes de reintentar.':
      e.error?.message || 'No pudimos confirmar la operación. Revisa tu conexión y vuelve a intentarlo.';
  }
  consultar(){
    this.grupo=undefined;
    this.enviando=true;this.error='';this.modo='gestion';this.paso=0;
    this.acceso={...this.acceso,codigo:this.acceso.codigo.trim().toUpperCase()};
    this.api.consultar(this.acceso).subscribe({next:g=>{
      this.grupo=g;this.enviando=false;
      this.datos.externo=g.externo;this.datos.pastor=g.pastor??'';this.datos.lider=g.lider??'';
      this.datos.anfitrion.dias=g.personas.filter(p=>p.responsable).map(p=>p.dia);
      this.datos.anfitrion.diasBus=g.personas.filter(p=>p.responsable && p.requiere_bus).map(p=>p.dia);
      if(!g.activo)this.enlace='';
    },error:e=>{this.enlace='';this.aviso='';this.fallo(e);}});
  }
  transporte(p:JornadaPrivada){
    if(this.enviando || p.asignado)return;
    this.enviando=true;
    this.api.transporte(this.acceso,p).subscribe({next:()=>{this.aviso='Transporte actualizado.';this.consultar();},error:e=>this.fallo(e)});
  }
  private mostrarEnlace(token:string|null){
    this.enlace=token?`${location.origin}/esperanza-santiago/inscripcion#invitacion=${encodeURIComponent(token)}`:'';
  }
  cambiarEnlace(generar:boolean){
    if(this.grupo?.activo && !confirm('El enlace anterior dejará de funcionar. ¿Continuar?'))return;
    this.enviando=true;this.error='';
    this.api.enlace(this.acceso,generar).subscribe({next:r=>{
      this.mostrarEnlace(r.enlace);this.enviando=false;
      if(this.grupo)this.grupo.activo=generar;
      this.aviso=generar?'Enlace generado. Guárdalo antes de salir.':'Enlace desactivado.';
    },error:e=>this.fallo(e)});
  }
  get compartir(){return 'https://wa.me/?text='+encodeURIComponent('Te invito a Esperanza Santiago. Inscríbete con mi grupo aquí: '+this.enlace);}
  descargar(){
    const contenido=['Esperanza Santiago 2027 · Inscripción de asistencia',
      ...this.personas.map(p=>`${p.nombres} ${p.apellidos}: ${this.descripcion(p)}`),
      'La solicitud de bus queda sujeta a confirmación.',
      `Código privado: ${this.acceso.codigo}. No lo compartas.`,
      `Para agregar personas usa «Ya estoy inscrito» en ${location.origin}${location.pathname}`];
    const a=document.createElement('a');
    a.href=URL.createObjectURL(new Blob([contenido.join('\n')],{type:'text/plain;charset=utf-8'}));
    a.download='esperanza-inscripcion-privada.txt';a.click();
    setTimeout(()=>URL.revokeObjectURL(a.href),10000);
  }
  async copiar(texto:string){
    try{await navigator.clipboard.writeText(texto);this.aviso='Copiado.';}
    catch{this.aviso='Selecciona el texto y cópialo manualmente.';}
  }
  get adicion(){return this.modo==='agregar';}
  elegirDias(p:Persona,dias:number[]){p.dias=dias;p.diasBus=undefined;}
  viajes(p:Persona){return this.opciones.filter(o=>o.dias.every(d=>p.dias.includes(d)));}
  descripcion(p:Persona){return p.dias.map(d=>`${d===23?'Sábado':'Domingo'}: ${p.diasBus?.includes(d)?'bus':'por cuenta propia'}`).join(' · ');}
  heredar(){
    if(!this.individual) for(const p of this.familia){
      p.dias=this.datos.anfitrion.dias;p.diasBus=this.datos.anfitrion.diasBus;
    }
  }
  cargar() {
    this.error='';
    this.api.evento().subscribe({next:e=>this.evento=e,error:()=>this.error='No pudimos consultar la inscripción. Revisa tu conexión.'});
  }
  get personas() { return this.adicion?this.datos.invitados:[this.datos.anfitrion,...this.datos.invitados]; }
  asientos(dia:number){return this.personas.filter(p=>p.diasBus?.includes(dia)).length;}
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
      dias:familiar?this.datos.anfitrion.dias:[],diasBus:familiar && !this.individual?this.datos.anfitrion.diasBus:undefined,
      pastor:familiar && !this.datos.externo?this.datos.pastor:null, lider:familiar && !this.datos.externo && this.datos.pastor!==this.infantil?this.datos.lider:null});
  }
  ir(paso:number) {
    if(paso===1)this.heredar();
    this.error=''; this.paso=paso;
    document.getElementById('progreso')?.scrollIntoView({block:'start'});
  }
  continuar(form:NgForm) {
    this.error='';
    this.heredar();
    const grupo=this.paso===0?[this.datos.anfitrion]:this.personas;
    const faltaDia = !grupo.length || grupo.some(p=>!p.dias.length || !p.diasBus);
    if(form.invalid || faltaDia) {
      form.control.markAllAsTouched();
      this.error=faltaDia?'Indica los días y si necesitas bus para cada persona.':'Revisa los campos obligatorios y el formato de los datos.';
      document.querySelector<HTMLElement>('form .ng-invalid')?.focus();
      return;
    }
    if(this.paso<2) { this.ir(this.paso+1); return; }
    if(this.enviando || !this.datos.autorizado || !this.datos.informado) return;
    this.enviando=true;
    const envio:Observable<Comprobante|null>=this.adicion?this.api.sumar(this.acceso,this.datos).pipe(map(()=>null)):this.api.inscribir(this.datos);
    envio.subscribe({
      next:r=>{
        this.enviando=false;this.aviso='';this.comprobante=r??undefined;
        if(r?.codigo)this.acceso={telefono:this.datos.anfitrion.telefono,codigo:r.codigo};
        if(r?.enlace)this.mostrarEnlace(r.enlace);
        this.ir(3);
      },error:e=>this.fallo(e)
    });
  }
  mas() {
    this.modo='agregar';this.individual=!this.datos.anfitrion.dias.length;this.aviso='';
    this.datos={...this.datos,id:crypto.randomUUID(),invitados:[],autorizado:false,informado:false};
    this.ir(1);
  }
}
