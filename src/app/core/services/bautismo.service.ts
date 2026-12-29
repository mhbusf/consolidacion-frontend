import { HttpClient, HttpParams, HttpResponse } from '@angular/common/http';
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
  BautismoReporte,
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

  exportarDiplomas(jornadaId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/jornadas/${jornadaId}/diplomas/xlsx`, {
      observe: 'response',
      responseType: 'blob',
    });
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

  reporte(): Observable<BautismoReporte> {
    return this.http.get<BautismoReporte>(`${this.api}/reportes`);
  }

  exportarReporte(anio?: number, redId?: number): Observable<HttpResponse<Blob>> {
    let params = new HttpParams();
    if (anio !== undefined) params = params.set('anio', anio);
    if (redId !== undefined) params = params.set('redId', redId);
    return this.http.get(`${this.api}/reportes/xlsx`, {
      params,
      observe: 'response',
      responseType: 'blob',
    });
  }

  exportarBautizadosPorProceso(jornadaId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/reportes/bautizados/xlsx`, {
      params: new HttpParams().set('jornadaId', jornadaId),
      observe: 'response',
      responseType: 'blob',
    });
  }

  exportarBautizadosPorAnio(anio: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/reportes/bautizados/xlsx`, {
      params: new HttpParams().set('anio', anio),
      observe: 'response',
      responseType: 'blob',
    });
  }

  informeInstitucional(anio: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/reportes/institucional/pdf`, {
      params: { anio }, observe: 'response', responseType: 'blob',
    });
  }

  exportarReportePdf(): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/reportes/ultimo-proceso/pdf`, {
      observe: 'response',
      responseType: 'blob',
    });
  }

  jornadaPublica(token: string): Observable<BautismoJornadaPublica> {
    return this.http.get<BautismoJornadaPublica>(`${this.publicApi}/${encodeURIComponent(token)}`);
  }

  inscribir(token: string, request: CrearBautismoInscripcionRequest): Observable<BautismoInscripcionResultado> {
    return this.http.post<BautismoInscripcionResultado>(
      `${this.publicApi}/${encodeURIComponent(token)}/inscripciones`, request);
  }
}
