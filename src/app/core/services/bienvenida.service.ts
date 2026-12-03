import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  BienvenidaInscripcion,
  BienvenidaInscripcionResultado,
  BienvenidaReunion,
  BienvenidaReunionPublica,
  CrearBienvenidaInscripcionRequest,
  CrearBienvenidaReunionRequest,
} from '../models/bienvenida.model';

@Injectable({ providedIn: 'root' })
export class BienvenidaService {
  private readonly http = inject(HttpClient);
  private readonly api = `${environment.apiUrl}/bienvenida`;
  private readonly publicApi = `${environment.apiUrl}/public/bienvenida`;

  reuniones(): Observable<BienvenidaReunion[]> {
    return this.http.get<BienvenidaReunion[]>(`${this.api}/reuniones`);
  }

  crearReunion(request: CrearBienvenidaReunionRequest): Observable<BienvenidaReunion> {
    return this.http.post<BienvenidaReunion>(`${this.api}/reuniones`, request);
  }

  cerrarReunion(id: number): Observable<void> {
    return this.http.put<void>(`${this.api}/reuniones/${id}/cerrar`, null);
  }

  vincularBautismo(id: number, bautismoJornadaId: number): Observable<BienvenidaReunion> {
    return this.http.put<BienvenidaReunion>(`${this.api}/reuniones/${id}/bautismo`, { bautismoJornadaId });
  }

  inscripciones(reunionId: number): Observable<BienvenidaInscripcion[]> {
    return this.http.get<BienvenidaInscripcion[]>(`${this.api}/reuniones/${reunionId}/inscripciones`);
  }

  actualizarAsistencia(id: number, asistio: boolean): Observable<BienvenidaInscripcion> {
    return this.http.put<BienvenidaInscripcion>(`${this.api}/inscripciones/${id}/asistencia`, { asistio });
  }

  reunionPublica(token: string): Observable<BienvenidaReunionPublica> {
    return this.http.get<BienvenidaReunionPublica>(`${this.publicApi}/${encodeURIComponent(token)}`);
  }

  inscribir(token: string, request: CrearBienvenidaInscripcionRequest): Observable<BienvenidaInscripcionResultado> {
    return this.http.post<BienvenidaInscripcionResultado>(
      `${this.publicApi}/${encodeURIComponent(token)}/inscripciones`, request);
  }
}
