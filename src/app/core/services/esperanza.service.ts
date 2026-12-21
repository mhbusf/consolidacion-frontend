import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { environment } from '../../../environments/environment';

export interface Evento { abierto: boolean; pastores: string[] }
export const vinculos = {ANFITRION:'Anfitrión', CONYUGE:'Esposo/a', HIJO:'Hijo/a', FAMILIAR:'Otro familiar', INVITADO:'Invitado/a'};
export type Vinculo = keyof typeof vinculos;
export interface Persona {
  nombres: string; apellidos: string; telefono: string; dias: number[];
  vinculo?: Exclude<Vinculo,'ANFITRION'>; familia?: string|null; pastor?: string|null; lider?: string|null;
}
export interface Solicitud {
  id: string; anfitrion: Persona; invitados: Persona[]; pastor: string; correo: string; lider: string;
  autorizado: boolean; informado: boolean;
}
export interface Pasajero extends Omit<Persona,'dias'|'telefono'|'vinculo'> {
  id: number; grupo: number; anfitrion: boolean; titular: string; contacto: string; telefono: string|null;
  correo: string; pastor_titular:string; lider_titular:string; vinculo:Vinculo; dia: number; bus: number|null; numero: number|null;
  abordo: boolean; cancelado: boolean; version: number;
}
export interface NuevoBus {
  numero: number; capacidad: number; patente: string; encargado: string; telefono: string;
  lugar: string; presentacion: string; salida: string; notas: string; dia: number;
}
export interface Bus extends NuevoBus { id: number; ocupados: number; presentes: number }
export interface Resumen {
  totales: { personas:number; anfitriones:number; familiares:number; invitados:number; ambos:number; sabado:number; domingo:number; solos:number; envios:number };
  dias: { dia:number; inscritos:number; asignados:number; presentes:number; anfitriones:number; familiares:number; invitados:number }[];
  redes: { dia:number; pastor:string; total:number }[];
  evolucion: { fecha_local:string; total:number }[];
  buses: Bus[];
}
export interface Registro { fecha:string; actor:string; accion:string; nombres:string; apellidos:string; dia:number; numero:number }
export interface Filtro { dia:number; bus:number|null; texto:string; pastor:string; estado:string; pagina:number }
export type Accion = 'ASIGNAR'|'LIBERAR'|'CANCELAR'|'RESTAURAR'|'ABORDAR'|'DESMARCAR';

@Injectable({ providedIn:'root' })
export class EsperanzaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/esperanza`;
  private readonly publica = `${environment.apiUrl}/public/esperanza`;
  evento() { return this.http.get<Evento>(this.publica); }
  inscribir(datos: Solicitud) { return this.http.post<void>(this.publica, datos); }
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
