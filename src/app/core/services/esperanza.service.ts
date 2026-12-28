import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface Evento { abierto: boolean; pastores: string[] }
export const vinculos = {ANFITRION:'Anfitrión', CONYUGE:'Esposo/a', HIJO:'Hijo/a', FAMILIAR:'Otro familiar', INVITADO:'Invitado/a'};
export type Vinculo = keyof typeof vinculos;
export interface Persona {
  nombres: string; apellidos: string; telefono: string; dias: number[]; diasBus?: number[];
  vinculo?: Exclude<Vinculo,'ANFITRION'>; familia?: string|null; pastor?: string|null; lider?: string|null;
}
export interface Solicitud {
  id: string; anfitrion: Persona; invitados: Persona[]; pastor: string; correo: string; lider: string;
  autorizado: boolean; informado: boolean;
  externo?:boolean; invitadoPor?:string; redOrigen?:string; invitacion?:string; generarEnlace?:boolean;
}
export interface Acceso {telefono:string; codigo:string}
export interface Comprobante {codigo:string|null; enlace:string|null}
export interface JornadaPrivada {
  id:number; nombres:string; apellidos:string; dia:number; version:number;
  requiere_bus:boolean; asignado:boolean; responsable:boolean;
}
export interface MiGrupo {externo:boolean; activo:boolean; personas:JornadaPrivada[]; pastor:string|null; lider:string|null}
export interface Pasajero extends Omit<Persona,'dias'|'telefono'|'vinculo'> {
  id: number; grupo: number; anfitrion: boolean; titular: string; contacto: string; telefono: string|null;
  correo: string; pastor_titular:string; lider_titular:string; vinculo:Vinculo; dia: number; bus: number|null; numero: number|null;
  abordo: boolean; cancelado: boolean; version: number;
  requiere_bus:boolean; externo:boolean; responsable:boolean; asociado:number|null; agrupacion:number;
  incompleto:boolean; bus_referencia:number|null; invitado_por:string|null; red_origen:string|null;
}
export interface NuevoBus {
  numero: number; capacidad: number; patente: string; encargado: string; telefono: string;
  lugar: string; presentacion: string; salida: string; notas: string; dia: number;
}
export interface Bus extends NuevoBus { id: number; ocupados: number; presentes: number }
export interface Resumen {
  totales: { personas:number; anfitriones:number; familiares:number; invitados:number; independientes:number; ambos:number; sabado:number; domingo:number; solos:number; envios:number };
  dias: { dia:number; inscritos:number; solicitudes:number; particulares:number; independientes:number; asignados:number; presentes:number; anfitriones:number; familiares:number; invitados:number }[];
  redes: { dia:number; pastor:string; total:number; invitados:number }[];
  evolucion: { fecha_local:string; total:number }[];
  buses: Bus[];
}
export interface Registro { fecha:string; actor:string; accion:string; nombres:string; apellidos:string; dia:number; numero:number }
export interface Filtro { dia:number; bus:number|null; texto:string; pastor:string; estado:string; pagina:number }
export type Accion = 'ASIGNAR'|'LIBERAR'|'CANCELAR'|'RESTAURAR'|'ABORDAR'|'DESMARCAR'|'SOLICITAR'|'PARTICULAR';

@Injectable({ providedIn:'root' })
export class EsperanzaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/esperanza`;
  private readonly publica = `${environment.apiUrl}/public/esperanza`;
  evento() { return this.http.get<Evento>(this.publica); }
  inscribir(datos: Solicitud) { return this.http.post<Comprobante>(this.publica, datos); }
  consultar(acceso:Acceso) { return this.http.post<MiGrupo>(`${this.publica}/grupo`,acceso); }
  enlace(acceso:Acceso,generar:boolean) { return this.http.post<Comprobante>(`${this.publica}/enlace`,acceso,{params:{generar}}); }
  sumar(acceso:Acceso,datos:Solicitud) {
    const {id,invitados:personas,autorizado,informado}=datos;
    return this.http.post<void>(`${this.publica}/agregar`,{acceso,id,personas,autorizado,informado});
  }
  transporte(acceso:Acceso,p:JornadaPrivada) {
    return this.http.post<void>(`${this.publica}/transporte`,{acceso,plaza:{id:p.id,version:p.version},dia:p.dia,requiereBus:!p.requiere_bus});
  }
  renovar(grupo:number){return this.http.post<Comprobante>(`${this.api}/grupos/${grupo}/codigo`,{});}
  vincular(grupo:number,anfitrion:number){return this.http.post<void>(`${this.api}/vincular`,{grupo,anfitrion});}
  abrir(valor:boolean) { return this.http.put<void>(`${this.api}/abierto/${valor}`, {}); }
  resumen() { return this.http.get<Resumen>(`${this.api}/resumen`); }
  buses() { return this.http.get<Bus[]>(`${this.api}/buses`); }
  crear(bus:NuevoBus) { return this.http.post<void>(`${this.api}/buses`, bus); }
  lista(f:Filtro) { return this.http.post<Pasajero[]>(`${this.api}/lista`, f); }
  historial(grupo:number) { return this.http.get<Registro[]>(`${this.api}/historial/${grupo}`); }
  editar(id:number,p:Persona) { return this.http.put<void>(`${this.api}/personas/${id}`,p); }
  agregar(grupo:number,p:Persona) { return this.http.post<void>(`${this.api}/grupos/${grupo}`,p); }
  cambiar(accion:Accion,dia:number,bus:number|null,filas:Pasajero[]) {
    const plazas = filas.map(({id,version}) => ({id,version}));
    return this.http.put<void>(`${this.api}/asientos`,{accion,dia,bus,plazas});
  }
  reporte(f:Filtro,formato:string,resumen=false) {
    return this.http.post(`${this.api}/reporte/${formato}`,f,{params:{resumen},responseType:'blob'});
  }
}
