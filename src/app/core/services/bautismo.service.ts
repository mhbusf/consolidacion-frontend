import { HttpClient, HttpParams } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BautismoDashboard,
  BautismoInscripcion,
  BautismoInscripcionResultado,
  BautismoJornada,
  BautismoJornadaPublica,
  BautismoRed,
  BautismoResultado,
  CrearBautismoInscripcionRequest,
  CrearBautismoJornadaRequest,
} from '../models/bautismo.model';

@Injectable({ providedIn: 'root' })
export class BautismoService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/bautismo`;
  private readonly publicApi = `${environment.apiUrl}/public/bautismo`;

  jornadas(): Observable<BautismoJornada[]> {
    return this.http.get<BautismoJornada[]>(`${this.api}/jornadas`);
  }

  crearJornada(request: CrearBautismoJornadaRequest): Observable<BautismoJornada> {
    return this.http.post<BautismoJornada>(`${this.api}/jornadas`, request);
  }

  cerrarJornada(id: number): Observable<void> {
    return this.http.put<void>(`${this.api}/jornadas/${id}/cerrar`, null);
  }

  inscripciones(jornadaId: number): Observable<BautismoInscripcion[]> {
    return this.http.get<BautismoInscripcion[]>(`${this.api}/jornadas/${jornadaId}/inscripciones`);
  }

  actualizarResultado(id: number, resultado: BautismoResultado): Observable<BautismoInscripcion> {
    return this.http.put<BautismoInscripcion>(`${this.api}/inscripciones/${id}/resultado`, { resultado });
  }

  redes(): Observable<BautismoRed[]> {
    return this.http.get<BautismoRed[]>(`${this.api}/redes`);
  }

  crearRed(nombre: string): Observable<BautismoRed> {
    return this.http.post<BautismoRed>(`${this.api}/redes`, { nombre });
  }

  actualizarEstadoRed(id: number, activa: boolean): Observable<BautismoRed> {
    return this.http.put<BautismoRed>(`${this.api}/redes/${id}/estado`, { activa });
  }

  dashboard(anio?: number, redId?: number): Observable<BautismoDashboard> {
    let params = new HttpParams();
    if (anio !== undefined) params = params.set('anio', anio);
    if (redId !== undefined) params = params.set('redId', redId);
    return this.http.get<BautismoDashboard>(`${this.api}/dashboard`, { params });
  }

  jornadaPublica(token: string): Observable<BautismoJornadaPublica> {
    return this.http.get<BautismoJornadaPublica>(`${this.publicApi}/${encodeURIComponent(token)}`);
  }

  inscribir(token: string, request: CrearBautismoInscripcionRequest): Observable<BautismoInscripcionResultado> {
    return this.http.post<BautismoInscripcionResultado>(
      `${this.publicApi}/${encodeURIComponent(token)}/inscripciones`, request);
  }
}
