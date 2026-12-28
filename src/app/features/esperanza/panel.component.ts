import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { forkJoin, interval, Observable, of } from 'rxjs';
import { Accion, Bus, EsperanzaService, Evento, Filtro, NuevoBus, Pasajero, Persona, Registro, Resumen, vinculos } from '../../core/services/esperanza.service';
import { FamiliaComponent } from './familia.component';

function nuevoBus(dia:number):NuevoBus {
  return {dia,numero:1,capacidad:45,patente:'',encargado:'',telefono:'',lugar:'Catedral de la Alabanza',presentacion:'',salida:'',notas:''};
}
function filtros(dia:number):Filtro { return {dia,estado:'TODOS',bus:null,pastor:'',texto:'',pagina:0}; }

@Component({
  imports:[FormsModule,DatePipe,FamiliaComponent], changeDetection:ChangeDetectionStrategy.Eager,
  templateUrl:'./panel.component.html',styleUrl:'./esperanza.css'
})
export class PanelComponent {
  readonly vinculos=vinculos;
  private readonly api=inject(EsperanzaService);
  readonly secciones=['Panel general','Inscripciones','Buses','Asignación','Pasar lista','Reportes','Formulario'];
  readonly estados=[['TODOS','Todos los activos'],['CONGREGACION','Congregación'],['FAMILIAS','Grupos familiares'],['INDEPENDIENTES','Invitados sin anfitrión'],
    ['VINCULADOS','Invitados con anfitrión'],['TRANSPORTE','Solicitan bus'],['PARTICULAR','Por cuenta propia'],
    ['SIN_BUS','Solicitaron bus sin asignación'],['INCOMPLETOS','Grupos con asignación parcial'],['ASIGNADOS','Con bus'],
    ['PENDIENTES','Pendientes de abordar'],['ABORDARON','Abordaron'],['CANCELADOS','Cancelados'],['DUPLICADOS','Posibles duplicados']];
  codigo?:{grupo:number;valor:string;contacto:string};
  readonly redondear=Math.ceil;
  readonly url=location.origin+'/esperanza-santiago/inscripcion';
  qr='';
  vista=0;
  evento?:Evento;
  resumen?:Resumen;
  filtro=filtros(23);
  bus=nuevoBus(23);
  buses:Bus[]=[];
  destino:number|null=null;
  grupos:Pasajero[][]=[];
  seleccion:Pasajero[]=[];
  historial:Registro[]=[];
  detalle?:number;
  edicion?:{fila:Pasajero; persona:Persona; agregar:boolean};
  siguiente=false;
  guardando=false;
  cargando=false;
  error='';
  aviso='';
  private secuencia=0;

  constructor(){
    this.actualizar();
    interval(15000).pipe(takeUntilDestroyed()).subscribe(()=>{
      if(this.vista===4 && this.filtro.bus && !document.hidden && !this.guardando && !this.cargando) this.cargarLista(true);
    });
  }
  get delDia(){return this.buses.filter(b=>b.dia===this.filtro.dia);}
  get elegido(){return this.buses.find(b=>b.id===this.filtro.bus);}
  get capacidad(){return this.delDia.reduce((n,b)=>n+b.capacidad,0);}
  get jornada(){return this.resumen?.dias.find(d=>d.dia===this.filtro.dia) ?? {inscritos:0,solicitudes:0,particulares:0,independientes:0,asignados:0,presentes:0,anfitriones:0,familiares:0,invitados:0};}
  get esLista(){return [1,3,4,5].includes(this.vista);}
  get disponibles(){const b=this.buses.find(b=>b.id===this.destino); return b?b.capacidad-b.ocupados:0;}

  ir(vista:number,dia=this.filtro.dia,bus:number|null=null){
    if(this.guardando)return;
    this.vista=vista; this.filtro={...filtros(dia),bus};
    this.bus=nuevoBus(dia); this.destino=null; this.aviso=''; this.error='';
    if(vista===3)this.filtro.estado='SIN_BUS';
    this.actualizar();
    if(vista===6 && !this.qr) void this.generarQr();
  }
  actualizar(){
    this.edicion=undefined; this.detalle=undefined; this.error='';this.codigo=undefined;
    if(this.esLista){this.cargarLista();return;}
    const n=++this.secuencia;
    this.cargando=true;
    forkJoin({evento:this.api.evento(),resumen:this.api.resumen()}).subscribe({
      next:r=>{if(n!==this.secuencia)return;this.evento=r.evento;this.resumen=r.resumen;this.buses=r.resumen.buses;this.cargando=false;},
      error:()=>{if(n===this.secuencia)this.fallo();}
    });
  }
  buscar(pagina=0){
    this.filtro.pagina=pagina;this.aviso='';this.error='';this.detalle=undefined;this.edicion=undefined;this.codigo=undefined;
    this.cargarLista();
  }
  cargarLista(silenciosa=false){
    const n=++this.secuencia;
    this.cargando=true;
    if(!silenciosa){this.grupos=[];this.seleccion=[];this.siguiente=false;}
    const pedir=this.vista!==4 || !!this.filtro.bus;
    forkJoin({buses:this.api.buses(),filas:pedir?this.api.lista({...this.filtro}):of([] as Pasajero[])}).subscribe({
      next:({buses,filas})=>{
        if(n!==this.secuencia)return;
        this.cargando=false; this.buses=buses;
        const grupos=new Map<number,Pasajero[]>();
        const agrupaciones=new Set<number>();
        for(const p of filas){
          agrupaciones.add(p.agrupacion);
          if(agrupaciones.size>20)break;
          const clave=this.vista===3?p.agrupacion:p.grupo;
          if(!grupos.has(clave)) grupos.set(clave,[]);
          grupos.get(clave)!.push(p);
        }
        this.siguiente=agrupaciones.size>20;
        this.grupos=[...grupos.values()];
        if(pedir && !filas.length && this.filtro.pagina>0)this.buscar(this.filtro.pagina-1);
      },error:()=>{if(n===this.secuencia)this.fallo();}
    });
  }
  fallo(){this.cargando=false;this.error='No se pudo actualizar. Comprueba la conexión y vuelve a cargar los datos.';}
  guardar(peticion:Observable<void>,mensaje:string){
    if(this.guardando)return;
    this.guardando=true;this.error='';this.aviso='';
    peticion.subscribe({next:()=>{
      this.guardando=false;this.aviso=mensaje;
      if(this.vista===2)this.bus=nuevoBus(this.filtro.dia);
      this.actualizar();
    },error:e=>{
      this.guardando=false;
      this.error=e.error?.message || 'No se confirmó el cambio. Comprueba tu conexión y actualiza la lista.';
    }});
  }
  apertura(){if(this.evento)this.guardar(this.api.abrir(!this.evento.abierto),'Estado de inscripción actualizado.');}
  crear(){this.guardar(this.api.crear(this.bus),'Bus creado.');}
  marcar(filas:Pasajero[],marcado:boolean){
    const ids=new Set(filas.map(p=>p.id));
    this.seleccion=this.seleccion.filter(p=>!ids.has(p.id));
    if(marcado)this.seleccion.push(...filas.filter(p=>p.requiere_bus && !p.abordo && !p.cancelado && (!this.destino || p.bus!==this.destino)));
  }
  cambiar(accion:Accion,filas:Pasajero[],bus:number|null=null){
    if(!filas.length || this.guardando)return;
    if(accion==='PARTICULAR' && !confirm('¿Cambiar a transporte particular y liberar el asiento de esta jornada?'))return;
    if(['CANCELAR','LIBERAR','DESMARCAR','RESTAURAR'].includes(accion) && !confirm(`¿Confirmas ${accion.toLowerCase()} para el ${this.filtro.dia} de enero?`))return;
    this.guardar(this.api.cambiar(accion,this.filtro.dia,bus,filas),'Cambio guardado.');
  }
  editar(fila:Pasajero,agregar=false){
    this.edicion={fila,agregar,persona:{nombres:agregar?'':fila.nombres,apellidos:agregar?'':fila.apellidos,
      telefono:agregar?'':fila.telefono??'',dias:[fila.dia],diasBus:agregar?undefined:fila.requiere_bus?[fila.dia]:[],
      vinculo:agregar?'INVITADO':fila.vinculo==='ANFITRION'?undefined:fila.vinculo,
      familia:agregar?null:fila.familia,pastor:agregar?null:fila.pastor,lider:agregar?null:fila.lider}};
  }
  guardarPersona(){
    if(!this.edicion)return;
    const {fila,persona,agregar}=this.edicion;
    this.guardar(agregar?this.api.agregar(fila.grupo,persona):this.api.editar(fila.id,persona),'Datos guardados.');
  }
  renovar(p:Pasajero){
    if(!confirm(`¿Emitir un código privado para ${p.titular}? Se desactivarán el código y el enlace de invitación anteriores.`))return;
    this.guardando=true;this.codigo=undefined;
    this.api.renovar(p.grupo).subscribe({next:r=>{
      this.guardando=false;
      if(r.codigo)this.codigo={grupo:p.grupo,valor:r.codigo,contacto:p.contacto};
    },error:()=>{this.guardando=false;this.error='No se pudo emitir el código.';}});
  }
  async copiarCodigo(valor:string){
    try {
      await navigator.clipboard.writeText(`Esperanza Santiago · Código privado: ${valor}. No lo compartas. Entra a ${this.url} y elige «Ya estoy inscrito».`);
      this.aviso='Mensaje copiado. Pégalo solo en el chat del titular verificado.';
    } catch {this.error='Copia el código manualmente.';}
  }
  vincular(p:Pasajero){
    const id=Number(prompt('Número del grupo anfitrión de la congregación'));
    if(Number.isSafeInteger(id) && id>0 && confirm(`¿Vincular el grupo ${p.grupo} de ${p.titular} al grupo ${id}?`))
      this.guardar(this.api.vincular(p.grupo,id),'Grupo asociado. Revisa las asignaciones.');
  }
  verHistorial(grupo:number){
    this.detalle=this.detalle===grupo?undefined:grupo;this.historial=[];
    if(this.detalle)this.api.historial(grupo).subscribe({next:r=>{if(this.detalle===grupo)this.historial=r;},error:()=>this.fallo()});
  }
  whatsapp(p:Pasajero){
    const b=this.buses.find(b=>b.id===p.bus);
    const mensaje=`Esperanza Santiago 2027 · Hola, ${p.titular}. `+(b?
      `Traslado de ${p.nombres} ${p.apellidos} el ${b.dia} de enero: bus ${b.numero}. ${b.lugar}. Presentación ${b.presentacion.slice(0,5)}, salida ${b.salida.slice(0,5)}.`:'Te escribimos por tu inscripción al evento.');
    return 'https://wa.me/56'+p.contacto+'?text='+encodeURIComponent(mensaje);
  }
  confirmarGrupo(grupo:Pasajero[]){
    const asignados=new Map<number,number>();
    for(const p of grupo){
      if(!p.requiere_bus)continue;
      if(!p.bus)return '';
      asignados.set(p.bus,(asignados.get(p.bus)??0)+1);
    }
    const buses=this.delDia.filter(b=>asignados.has(b.id));
    if(!buses.length || buses.length!==asignados.size)return '';
    const detalle=buses.map(b=>`Bus ${b.numero} · ${asignados.get(b.id)} pasajero(s)\n${b.lugar} · Presentación ${b.presentacion.slice(0,5)} · Salida ${b.salida.slice(0,5)}`).join('\n\n');
    const texto=`*Esperanza Santiago 2027*\nHola, ${grupo[0].titular}. Te confirmamos el traslado de tu grupo para el ${grupo[0].dia} de enero.\n\n${detalle}\n\nTe solicitamos llegar puntualmente. ¡Dios te bendiga!\nCatedral de la Alabanza`;
    return `https://wa.me/56${grupo[0].contacto}?text=${encodeURIComponent(texto)}`;
  }
  descargar(formato:string,resumen=false){
    const filtro={...this.filtro};
    this.api.reporte(filtro,formato,resumen).subscribe({next:blob=>{
      const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=`esperanza-${resumen?'resumen':filtro.dia}.${formato}`;a.click();
      setTimeout(()=>URL.revokeObjectURL(a.href),10000);
    },error:()=>this.error='No se pudo exportar. Comprueba la conexión y limita el reporte a 10.000 filas.'});
  }
  async generarQr(){
    try {
      const {encode}=await import('uqr');const qr=encode(this.url,{border:4,ecc:'M'});
      const c=document.createElement('canvas');c.width=c.height=qr.size*9;
      const ctx=c.getContext('2d')!;ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.fillStyle='#122f69';
      qr.data.forEach((row,y)=>row.forEach((dark,x)=>{if(dark)ctx.fillRect(x*9,y*9,9,9);}));
      this.qr=c.toDataURL();
    } catch { this.error='No se pudo generar el QR. Puedes compartir el enlace.'; }
  }
}
