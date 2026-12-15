import { Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable, catchError, shareReplay, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  EncuentroAsistencia, EncuentroCiclo, EncuentroDashboard, EncuentroInscripcion,
  EncuentroParticipante, EncuentroPersona, EncuentroAsistenciaPublica, EncuentroImportacion,
  EncuentroTipoReporte,
  EncuentroContinuidadPreview, EncuentroContinuidadResultado, EncuentroNoContinuidad,
  EncuentroInscripcionPublica, ActualizarEncuentroInscripcion,
  EncuentroResumenGeneral, EncuentroInscripcionTardiaRequest, EncuentroInscripcionTardiaResponse,
} from '../models/encuentro-poder.model';

@Injectable({ providedIn: 'root' })
export class EncuentroPoderService {
  private readonly api = `${environment.apiUrl}/encuentro-poder`;
  private readonly publicApi = `${environment.apiUrl}/public/encuentro-poder`;
  private ciclosCache$?: Observable<EncuentroCiclo[]>;

  constructor(private http: HttpClient) {}

  ciclos(): Observable<EncuentroCiclo[]> {
    this.ciclosCache$ ??= this.http.get<EncuentroCiclo[]>(`${this.api}/ciclos`).pipe(
      catchError(error => { this.ciclosCache$ = undefined; return throwError(() => error); }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.ciclosCache$;
  }
  dashboard(cicloId: number): Observable<EncuentroDashboard> { return this.http.get<EncuentroDashboard>(`${this.api}/dashboard`, { params: { cicloId } }); }
  resumenGeneral(): Observable<EncuentroResumenGeneral> { return this.http.get<EncuentroResumenGeneral>(`${this.api}/resumen-general`); }
  inscritos(cicloId: number): Observable<EncuentroInscripcion[]> { return this.http.get<EncuentroInscripcion[]>(`${this.api}/ciclos/${cicloId}/inscritos`); }
  inscribirTardia(cicloId: number, request: EncuentroInscripcionTardiaRequest): Observable<EncuentroInscripcionTardiaResponse> { return this.http.post<EncuentroInscripcionTardiaResponse>(`${this.api}/ciclos/${cicloId}/inscripciones-tardias`, request); }
  actualizarInscripcion(inscripcionId: number, request: ActualizarEncuentroInscripcion): Observable<EncuentroInscripcion> { return this.http.put<EncuentroInscripcion>(`${this.api}/inscripciones/${inscripcionId}`, request); }
  buscarPersonas(texto: string): Observable<EncuentroPersona[]> { return this.http.get<EncuentroPersona[]>(`${this.api}/personas`, { params: { texto } }); }
  historial(id: number): Observable<EncuentroParticipante> { return this.http.get<EncuentroParticipante>(`${this.api}/personas/${id}/historial`); }
  registrarAsistencia(personaId: number, claseId: number): Observable<EncuentroAsistencia> { return this.http.post<EncuentroAsistencia>(`${this.api}/asistencias`, { personaId, claseId }); }
  crearCiclo(request: { nombre: string; fechaInicio: string; clase0?: string; clase1: string; clase2: string; clase3: string }): Observable<EncuentroCiclo> { return this.http.post<EncuentroCiclo>(`${this.api}/ciclos`, request).pipe(tap(() => this.ciclosCache$ = undefined)); }
  cerrarCiclo(id: number): Observable<void> { return this.http.put<void>(`${this.api}/ciclos/${id}/cerrar`, null).pipe(tap(() => this.ciclosCache$ = undefined)); }
  infoInscripcion(token: string): Observable<EncuentroInscripcionPublica> { return this.http.get<EncuentroInscripcionPublica>(`${this.publicApi}/${token}`); }
  inscribir(token: string, request: { nombreCompleto: string; telefono: string; comuna?: string; invitadoPor?: string; tiempoCatedral?: string }): Observable<EncuentroInscripcion> { return this.http.post<EncuentroInscripcion>(`${this.publicApi}/${token}/inscripciones`, request); }
  infoAsistencia(token: string): Observable<EncuentroAsistenciaPublica> { return this.http.get<EncuentroAsistenciaPublica>(`${this.publicApi}/asistencia/${token}`); }
  autoAsistencia(token: string, request: { nombreCompleto: string; telefono: string }): Observable<EncuentroAsistencia> { return this.http.post<EncuentroAsistencia>(`${this.publicApi}/asistencia/${token}`, request); }
  exportar(cicloId: number): Observable<Blob> { return this.http.get(`${this.api}/ciclos/${cicloId}/exportar`, { responseType: 'blob' }); }
  exportarReporte(cicloId: number, tipo: EncuentroTipoReporte): Observable<Blob> { return this.http.get(`${this.api}/ciclos/${cicloId}/reportes/${tipo}`, { responseType: 'blob' }); }
  exportarReporteTemporadaPdf(anio: number): Observable<HttpResponse<Blob>> { return this.http.get(`${this.api}/reportes/temporada/pdf`, { params: { anio }, observe: 'response', responseType: 'blob' }); }
  importar(cicloId: number, archivo: File): Observable<EncuentroImportacion> { const body = new FormData(); body.append('archivo', archivo); return this.http.post<EncuentroImportacion>(`${this.api}/ciclos/${cicloId}/importar`, body); }
  previewContinuidad(cicloId: number): Observable<EncuentroContinuidadPreview> { return this.http.get<EncuentroContinuidadPreview>(`${this.api}/ciclos/${cicloId}/continuidad-clase-1/preview`); }
  confirmarContinuidad(cicloId: number, previewToken: string): Observable<EncuentroContinuidadResultado> { return this.http.post<EncuentroContinuidadResultado>(`${this.api}/ciclos/${cicloId}/continuidad-clase-1/confirmar`, { previewToken }); }
  historialNoContinuaron(cicloId: number): Observable<EncuentroNoContinuidad[]> { return this.http.get<EncuentroNoContinuidad[]>(`${this.api}/ciclos/${cicloId}/no-continuaron`); }
  reintegrar(inscripcionId: number): Observable<EncuentroNoContinuidad> { return this.http.put<EncuentroNoContinuidad>(`${this.api}/inscripciones/${inscripcionId}/reintegrar`, null); }
  urlExportacion(cicloId: number): string { return `${this.api}/ciclos/${cicloId}/exportar`; }
}
