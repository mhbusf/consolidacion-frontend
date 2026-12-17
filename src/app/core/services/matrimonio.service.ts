import { HttpClient, HttpResponse } from '@angular/common/http';
import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CrearMatrimonioCicloRequest,
  MatrimonioAsistencia,
  MatrimonioAsistenciaPublica,
  MatrimonioCiclo,
  MatrimonioCicloPublico,
  MatrimonioCorreccionGasto,
  MatrimonioCorreccionOfrenda,
  MatrimonioCorreccionPago,
  MatrimonioCorreccionStock,
  MatrimonioCorreccionVenta,
  MatrimonioFinanzas,
  MatrimonioGastoRequest,
  MatrimonioInscripcion,
  MatrimonioMovimiento,
  MatrimonioOfrendaRequest,
  MatrimonioPagoRequest,
  MatrimonioRegistroPublicoRequest,
  MatrimonioVentaRequest,
  MatrimonioClaseRequest,
} from '../models/matrimonio.model';

@Injectable({ providedIn: 'root' })
export class MatrimonioService {
  private readonly api = `${environment.apiUrl}/matrimonio`;
  private readonly publicApi = `${environment.apiUrl}/public/matrimonio`;

  constructor(private readonly http: HttpClient) {}

  infoPublica(token: string): Observable<MatrimonioCicloPublico> {
    return this.http.get<MatrimonioCicloPublico>(`${this.publicApi}/ciclos/${encodeURIComponent(token)}`);
  }

  inscribir(token: string, request: MatrimonioRegistroPublicoRequest): Observable<{ resultado: string }> {
    return this.http.post<{ resultado: string }>(`${this.publicApi}/ciclos/${encodeURIComponent(token)}/inscripciones`, request);
  }

  infoAsistencia(token: string): Observable<MatrimonioAsistenciaPublica> {
    return this.http.get<MatrimonioAsistenciaPublica>(`${this.publicApi}/asistencia/${encodeURIComponent(token)}`);
  }

  registrarAsistencia(token: string, inscripcionId: string): Observable<{ resultado: string }> {
    return this.http.post<{ resultado: string }>(`${this.publicApi}/asistencia/${encodeURIComponent(token)}`, { inscripcionId });
  }

  ciclos(): Observable<MatrimonioCiclo[]> {
    return this.http.get<MatrimonioCiclo[]>(`${this.api}/ciclos`);
  }

  crearCiclo(request: CrearMatrimonioCicloRequest): Observable<MatrimonioCiclo> {
    return this.http.post<MatrimonioCiclo>(`${this.api}/ciclos`, request);
  }

  reemplazarClases(cicloId: number, clases: MatrimonioClaseRequest[]): Observable<MatrimonioCiclo> {
    return this.http.put<MatrimonioCiclo>(`${this.api}/ciclos/${cicloId}/clases`, { clases });
  }

  abrirCiclo(cicloId: number): Observable<MatrimonioCiclo> {
    return this.http.put<MatrimonioCiclo>(`${this.api}/ciclos/${cicloId}/abrir`, null);
  }

  cerrarCiclo(cicloId: number): Observable<MatrimonioCiclo> {
    return this.http.put<MatrimonioCiclo>(`${this.api}/ciclos/${cicloId}/cerrar`, null);
  }

  inscripciones(cicloId: number): Observable<MatrimonioInscripcion[]> {
    return this.http.get<MatrimonioInscripcion[]>(`${this.api}/ciclos/${cicloId}/inscripciones`);
  }

  asistencias(cicloId: number): Observable<MatrimonioAsistencia[]> {
    return this.http.get<MatrimonioAsistencia[]>(`${this.api}/ciclos/${cicloId}/asistencias`);
  }

  cambiarAsistencia(inscripcionId: number, claseId: number, presente: boolean, motivo: string | null): Observable<MatrimonioAsistencia> {
    return this.http.put<MatrimonioAsistencia>(`${this.api}/inscripciones/${inscripcionId}/asistencias/${claseId}`, { presente, motivo });
  }

  finanzas(cicloId: number): Observable<MatrimonioFinanzas> {
    return this.http.get<MatrimonioFinanzas>(`${this.api}/ciclos/${cicloId}/finanzas`);
  }

  registrarStock(cicloId: number, cantidad: number): Observable<MatrimonioMovimiento> {
    return this.http.post<MatrimonioMovimiento>(`${this.api}/ciclos/${cicloId}/finanzas/stock`, { cantidad });
  }

  registrarVenta(cicloId: number, request: MatrimonioVentaRequest): Observable<MatrimonioMovimiento> {
    return this.http.post<MatrimonioMovimiento>(`${this.api}/ciclos/${cicloId}/finanzas/ventas`, request);
  }

  registrarPago(cicloId: number, request: MatrimonioPagoRequest, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.post<MatrimonioMovimiento>(`${this.api}/ciclos/${cicloId}/finanzas/pagos`, this.multipart(request, comprobante));
  }

  registrarOfrenda(cicloId: number, request: MatrimonioOfrendaRequest, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.post<MatrimonioMovimiento>(`${this.api}/ciclos/${cicloId}/finanzas/ofrendas`, this.multipart(request, comprobante));
  }

  registrarGasto(cicloId: number, request: MatrimonioGastoRequest, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.post<MatrimonioMovimiento>(`${this.api}/ciclos/${cicloId}/finanzas/gastos`, this.multipart(request, comprobante));
  }

  corregirStock(id: number, request: MatrimonioCorreccionStock): Observable<MatrimonioMovimiento> {
    return this.http.put<MatrimonioMovimiento>(`${this.api}/finanzas/stock/${id}/correccion`, request);
  }

  corregirVenta(id: number, request: MatrimonioCorreccionVenta): Observable<MatrimonioMovimiento> {
    return this.http.put<MatrimonioMovimiento>(`${this.api}/finanzas/ventas/${id}/correccion`, request);
  }

  corregirPago(id: number, request: MatrimonioCorreccionPago, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.put<MatrimonioMovimiento>(`${this.api}/finanzas/pagos/${id}/correccion`, this.multipart(request, comprobante));
  }

  corregirOfrenda(id: number, request: MatrimonioCorreccionOfrenda, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.put<MatrimonioMovimiento>(`${this.api}/finanzas/ofrendas/${id}/correccion`, this.multipart(request, comprobante));
  }

  corregirGasto(id: number, request: MatrimonioCorreccionGasto, comprobante?: File): Observable<MatrimonioMovimiento> {
    return this.http.put<MatrimonioMovimiento>(`${this.api}/finanzas/gastos/${id}/correccion`, this.multipart(request, comprobante));
  }

  comprobante(id: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/comprobantes/${id}`, { observe: 'response', responseType: 'blob' });
  }

  reporte(cicloId: number): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.api}/ciclos/${cicloId}/reporte.pdf`, { observe: 'response', responseType: 'blob' });
  }

  private multipart(request: object, comprobante?: File): FormData {
    const data = new FormData();
    data.append('datos', new Blob([JSON.stringify(request)], { type: 'application/json' }));
    if (comprobante) data.append('comprobante', comprobante, comprobante.name);
    return data;
  }
}
