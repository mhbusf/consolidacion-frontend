import { HttpClient } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CrearDiscipuladoCicloRequest,
  DiscipuladorOpcion,
  DiscipuladoAsistencia,
  DiscipuladoAsistenciaPublicaRequest,
  DiscipuladoCiclo,
  DiscipuladoDashboard,
  DiscipuladoLeccion,
  DiscipuladoFeedback,
  DiscipuladoInscripcionExcepcionalRequest,
  DiscipuladoInscripcionRequest,
  DiscipuladoLiderCiclo,
  DiscipuladoLiderDetalle,
  DiscipuladoParticipante,
  DiscipuladoPublicoAsistencia,
  DiscipuladoPublicoCiclo,
  EditarDiscipuladoLeccionRequest,
} from '../models/discipulado.model';

@Injectable({ providedIn: 'root' })
export class DiscipuladoService {
  private readonly api = `${environment.apiUrl}/discipulado`;
  private readonly publicApi = `${environment.apiUrl}/public/discipulado`;

  constructor(private readonly http: HttpClient) {}

  infoInscripcion(token: string): Observable<DiscipuladoPublicoCiclo> {
    return this.http.get<DiscipuladoPublicoCiclo>(`${this.publicApi}/ciclos/${encodeURIComponent(token)}`);
  }

  inscribir(token: string, request: DiscipuladoInscripcionRequest): Observable<{ mensaje: string; yaInscrito: boolean }> {
    return this.http.post<{ mensaje: string; yaInscrito: boolean }>(`${this.publicApi}/ciclos/${encodeURIComponent(token)}/inscripciones`, request);
  }

  infoAsistencia(token: string): Observable<DiscipuladoPublicoAsistencia> {
    return this.http.get<DiscipuladoPublicoAsistencia>(`${this.publicApi}/asistencia/${encodeURIComponent(token)}`);
  }

  registrarAsistenciaPublica(token: string, request: DiscipuladoAsistenciaPublicaRequest): Observable<{ mensaje: string; yaRegistrada: boolean }> {
    return this.http.post<{ mensaje: string; yaRegistrada: boolean }>(`${this.publicApi}/asistencia/${encodeURIComponent(token)}`, {
      nombreCompleto: `${request.nombre.trim()} ${request.apellido.trim()}`,
      telefono: request.telefono,
    });
  }

  ciclos(): Observable<DiscipuladoCiclo[]> {
    return this.http.get<DiscipuladoCiclo[]>(`${this.api}/ciclos`);
  }

  crearCiclo(request: CrearDiscipuladoCicloRequest): Observable<DiscipuladoCiclo> {
    return this.http.post<DiscipuladoCiclo>(`${this.api}/ciclos`, request);
  }

  editarLeccion(cicloId: number, leccionId: number, request: EditarDiscipuladoLeccionRequest): Observable<DiscipuladoLeccion> {
    return this.http.put<DiscipuladoLeccion>(`${this.api}/ciclos/${cicloId}/lecciones/${leccionId}`, request);
  }

  cerrarCiclo(cicloId: number): Observable<void> {
    return this.http.put<void>(`${this.api}/ciclos/${cicloId}/cerrar`, null);
  }

  dashboard(cicloId: number): Observable<DiscipuladoDashboard> {
    return this.http.get<DiscipuladoDashboard>(`${this.api}/ciclos/${cicloId}/dashboard`);
  }

  inscribirExcepcional(cicloId: number, request: DiscipuladoInscripcionExcepcionalRequest): Observable<DiscipuladoParticipante> {
    return this.http.post<DiscipuladoParticipante>(`${this.api}/ciclos/${cicloId}/inscripciones-excepcionales`, request);
  }

  actualizarAsistencia(inscripcionId: number, leccionId: number, asistio: boolean): Observable<DiscipuladoAsistencia> {
    return this.http.put<DiscipuladoAsistencia>(`${this.api}/inscripciones/${inscripcionId}/asistencias/${leccionId}`, { asistio });
  }

  discipuladores(): Observable<DiscipuladorOpcion[]> {
    return this.http.get<DiscipuladorOpcion[]>(`${this.api}/discipuladores`);
  }

  asignarDiscipulador(inscripcionId: number, discipuladorId: number | null): Observable<DiscipuladoParticipante> {
    return this.http.put<DiscipuladoParticipante>(`${this.api}/inscripciones/${inscripcionId}/discipulador`, {
      discipuladorId,
      desasignar: discipuladorId === null,
    });
  }

  ciclosLider(): Observable<DiscipuladoLiderCiclo[]> {
    return this.http.get<DiscipuladoLiderCiclo[]>(`${this.api}/lider/ciclos`);
  }

  participantesLider(cicloId: number): Observable<DiscipuladoParticipante[]> {
    return this.http.get<DiscipuladoParticipante[]>(`${this.api}/lider/ciclos/${cicloId}/participantes`);
  }

  detalleLider(inscripcionId: number): Observable<DiscipuladoLiderDetalle> {
    return this.http.get<DiscipuladoLiderDetalle>(`${this.api}/lider/inscripciones/${inscripcionId}`);
  }

  actualizarAsistenciaLider(inscripcionId: number, leccionId: number, asistio: boolean): Observable<DiscipuladoAsistencia> {
    return this.http.put<DiscipuladoAsistencia>(`${this.api}/lider/inscripciones/${inscripcionId}/asistencias/${leccionId}`, { asistio });
  }

  crearFeedback(inscripcionId: number, contenido: string): Observable<DiscipuladoFeedback> {
    return this.http.post<DiscipuladoFeedback>(`${this.api}/lider/inscripciones/${inscripcionId}/feedback`, { contenido });
  }
}
